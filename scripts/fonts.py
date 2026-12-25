"""원본 글꼴(OFL)에서 KS X 1001 한글 2,350자와 기본 라틴, 쓰는 부호만 남긴다. pip install fonttools brotli"""
import pathlib
from fontTools import subset
d = pathlib.Path(__file__).resolve().parent.parent / 'fonts'
hangul = ''.join(bytes([a, b]).decode('euc-kr') for a in range(0xB0, 0xC9) for b in range(0xA1, 0xFF))
marks = ''.join(map(chr, range(32, 127))) + '·…‘’“”「」『』~×→, '
passage = (d.parent / 'lib' / 'passage.mjs').read_text('utf8')
for src, dst, text in (('IBMPlexSansKR-Medium', 'plex-m', hangul + marks), ('IBMPlexSansKR-Bold', 'plex-b', hangul + marks), ('GowunBatang-Regular', 'batang', hangul + marks + passage)):
    subset.main([str(d / f'{src}.ttf'), f'--text={text}', '--flavor=woff2', '--name-IDs=', f'--output-file={d / (dst + ".woff2")}'])
    print(dst, (d / f'{dst}.woff2').stat().st_size)
