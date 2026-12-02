// Glyphs the AR probe generates into its MSDF atlas. Kept SDK-free so tests
// can verify coverage without loading IWSDK.

const LATIN =
  ' !"#$%&\'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~·';
const PINYIN = 'āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü';
/** Every Hanzi shown by the AR probe panel or ProbeSystem status rows. */
export const AR_HANZI =
  '技术验证欢迎你好汉字一二三十人大小口山木日月体输入操作抓取放置表面漂浮声音退出左右手无不已失败可用正在寻找确认按扳机';

export const AR_CHARSET = LATIN + PINYIN + AR_HANZI;
