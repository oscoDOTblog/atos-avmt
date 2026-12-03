// Glyphs the AR client generates into its MSDF atlas. Kept SDK-free so tests
// can verify coverage without loading IWSDK.

const LATIN =
  ' !"#$%&\'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~·';
const PINYIN = 'āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü';
/** Every Hanzi shown by the workstation panel or the AR systems (tested). */
export const AR_HANZI =
  '空间学习漂浮教程居中放到桌面大小高度声音退出扳机或捏合选择抓取定位菜单好的跳过用射线指向按起立方体握持键金色圆环上工作台会移你前回主完成已操确认寻找消置不可保重新';

export const AR_CHARSET = LATIN + PINYIN + AR_HANZI;
