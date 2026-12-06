#!/bin/sh
# NAS 파일 이름 검색기.
# NAS가 주기적으로 만드는 전체 파일 목록(TSV: 수정일<TAB>상대경로)에서 이름으로 찾는다.
# SMB 공유를 find로 걷지 않기 위한 도구다. 한글 파일명(NFD)도 NFC로 맞춰 비교한다.
#
# 사용: NAS_ROOT=<NAS 마운트 경로> sh nas_search.sh "단어 단어"
#   띄어 쓴 단어는 모두 경로에 있어야 하고, 하나 이상은 파일·폴더 이름에 있어야 한다.
# 출력: 첫 줄 "INFO:목록시각|전체건수", 다음 줄부터 "수정일<TAB>상대경로"(최대 300건). 오류는 "ERR:메시지".
#
# 목록 만들기(예시, NAS 자체 예약 작업으로 30분마다. NAS 안 로컬 디스크를 걸으니 빠르다):
#   cd /<nas-local-share-path> && find . -path './#*' -prune -o -print0 \
#     | xargs -0 stat -c '%y	%n' | sed 's|	\./|	|' > .index/nas_file_index.tsv.tmp \
#     && mv .index/nas_file_index.tsv.tmp .index/nas_file_index.tsv

export LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8
NAS="${NAS_ROOT:?NAS_ROOT를 NAS 마운트 경로로 설정하세요}"
SRC="${NAS_INDEX:-$NAS/.index/nas_file_index.tsv}"
CACHE="$HOME/Library/Caches/nas-search/nas_file_index.tsv"

[ -d "$NAS" ] || { echo "ERR:NAS가 연결되어 있지 않아요."; exit 0; }

# 목록을 로컬 캐시에 복사해 두고 검색한다. 캐시 갱신에 실패하면 NAS 원본 목록을 직접 읽는다.
if [ -f "$SRC" ] && [ -r "$SRC" ]; then
  INDEX="$SRC"
  if [ -f "$CACHE" ] && [ -r "$CACHE" ] && [ ! "$SRC" -nt "$CACHE" ]; then
    INDEX="$CACHE"
  elif mkdir -p "${CACHE%/*}" && mkdir "$CACHE.lock" 2>/dev/null; then
    # 잠금을 잡은 프로세스만 자기 임시파일과 잠금을 정리한다.
    TMP=""
    LOCK_OWNED=1
    cleanup() {
      [ "$LOCK_OWNED" = 1 ] || return 0
      LOCK_OWNED=0
      [ -z "$TMP" ] || rm -f "$TMP"
      rmdir "$CACHE.lock" 2>/dev/null || :
    }
    trap cleanup 0
    trap 'exit 1' 1 2 15
    TMP=$(mktemp "$CACHE.tmp.XXXXXX") || TMP=""
    if [ -n "$TMP" ] && cp -p "$SRC" "$TMP" && mv "$TMP" "$CACHE"; then
      TMP=""
      INDEX="$CACHE"
    else
      echo "WARN:캐시를 갱신하지 못해 NAS 원본 목록을 직접 검색합니다." >&2
    fi
    cleanup
    trap - 0 1 2 15
  else
    # 다른 프로세스가 갱신 중이거나 쓰기 불가: 기다리거나 남의 잠금을 지우지 않는다.
    echo "WARN:캐시 갱신을 건너뛰고 NAS 원본 목록을 직접 검색합니다." >&2
  fi
elif [ -f "$CACHE" ] && [ -r "$CACHE" ]; then
  INDEX="$CACHE"
  echo "WARN:NAS 원본 목록을 읽지 못해 캐시 목록을 검색합니다. 최신이 아닐 수 있어요." >&2
else
  echo "ERR:NAS 원본과 캐시 목록을 모두 읽을 수 없어요. 목록 생성 작업을 확인하세요."
  exit 0
fi

STAMP=$(stat -f "%Sm" -t "%m-%d %H:%M" "$INDEX")   # macOS stat. Linux는 stat -c '%y'
perl -CSAD -MUnicode::Normalize -e '
  my ($q, $stamp, $max) = @ARGV[0..2];
  my @t = grep { length } split /\s+/, lc NFC($q);
  exit 0 unless @t;
  my ($n, @best, @rest) = (0);
  open my $fh, "<:encoding(UTF-8)", $ARGV[3] or do { print "ERR:파일 목록을 열지 못했어요.\n"; exit 0; };
  while (my $line = <$fh>) {
    chomp $line;
    my ($d, $p) = split /\t/, $line, 2;
    next unless defined $p;
    my $lp = lc NFC($p);
    (my $name = $lp) =~ s{/$}{};
    $name =~ s{.*/}{};
    next if grep { index($lp, $_) < 0 } @t;      # 모든 단어가 경로에
    next unless grep { index($name, $_) >= 0 } @t; # 하나 이상은 이름에
    $n++;
    if (grep { index($name, $_) < 0 } @t) { push @rest, "$d\t$p" if @rest < $max; }
    else { push @best, "$d\t$p" if @best < $max; }
  }
  # 단어가 모두 이름에 든 것을 먼저(목록이 최근순이면 각각 최근순)
  my @out = (@best, @rest);
  splice @out, $max if @out > $max;
  print "INFO:$stamp|$n\n";
  print "$_\n" for @out;
' "$1" "$STAMP" 300 "$INDEX"
