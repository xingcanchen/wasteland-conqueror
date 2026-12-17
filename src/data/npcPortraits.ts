/**
 * 剧情人物（玩家与 NPC）及将领全名别称的立绘编号。
 * 立绘文件在 public/assets/portraits/<编号>.png；「旁白」「全服公告」这类系统播报不配立绘。
 */
export const NPC_PORTRAITS: Record<string, string> = {
  卢卡: "luka",
  工地少年与砖: "gongdi",
  负债大眼: "fuzhai",
  亚儿我要上厕索: "yaer",
  精灵王富贵: "fugui",
  白银之手: "baiyin",
  落羽: "luoyu",
  不专业反馒: "fanman",
  滚筒洗头机: "guntong",
  瓦努斯: "wanusi",
  柳丁: "liuding",
  马班: "maban",
  狐牙: "huya",
  猿牙: "yuanya",
  雷契尔: "leiqier",
  // 战地佬潜伏在落叶营地时的化名
  穿山甲: "zhandilao",
  "亚德·蜜獾": "yade", // 已编入GENERAL_DEFS；保留第9关的全名对白别称。
  皮曼: "piman",
  特蕾莎: "teleisha",
  威德利尔: "weidelier",
  女皇: "nvhuang",
  马蹄铁商会: "matie",
  红河镇矿主: "kuangzhu",
  红河镇佣兵: "yongbing",
  // 第 15~19 关（213 年锦川与十峰山）
  赤貘: "chimo",
  唐鹤: "tanghe",
  阿尔祖: "aerzu",
  戈摩: "gemo",
  李锦荣: "lijinrong",
  寒霜: "hanshuang",
  云松: "yunsong",
  林尚文: "linshangwen",
  霍格: "huoge",
  库博: "kubo",
  // 第 17 关（213 年金加仑港）
  墙角老六: "qiangjiao",
  陈建宏: "chenjianhong",
  阿比南: "abinan",
  苏尼尔: "suniel",
  // 212 年西洲牙氏族与河谷战事（青石县、松林峪、西洲市）
  熊牙: "xiongya",
  图门: "tumen",
  迪隆: "dilong",
  狮牙: "shiya",
  铁牙: "tieya",
  伯尼: "boni",
  河树: "heshu",
  // 火炬教会潜入河谷行省的外骨骼小队队长
  乌伦: "wulun",
  // 燃烧兵团的玩家，体质系机枪手
  戒烟: "jieyan",
  // 牛马小队余下的成员，和玩家里的异种
  芝麻糊: "zhimahu",
  肉肉: "rourou",
  鸦鸦: "yaya",
  藤藤: "tengteng",
  强人所难: "qiangrensuonan",
  // 巨石城的佣兵头子（212 年五环线）
  乌仇: "wuchou",
  // 石角部落千夫长（213 年府山）
  格瑞: "gerui",
  // 火炬教会“铁锋”骑士团团长与先行者“人皇”（213 年罗松山）
  巴斯金: "basijin",
  人皇: "renhuang",
  // 南方军团的万夫长（214~215 年婆罗行省、亚文特城）
  鲍德温: "baodewen",
  瑞恩: "ruien",
  // 212 年 G40 防线上的军团军官
  达尼尔: "daniel",
  彼得森: "peterson",
  佩雷恩: "pereen",
  // 第 36 万人队支援队的炮兵千夫长（214 年阿卡勒）、军团裁决者号舰长
  托兰: "tuolan",
  阿德里亚: "adeliya",
  // 企业第 26 突击队的士兵
  苏明: "suming",
  // 各兵团的玩家
  卡卡罗特: "kakaluote",
  我想静静: "jingjing",
  皮城伞兵: "pichengsanbing",
  伏地劳模: "fudilaomo",
  杀人之匕: "sharenzhibi",
  我最黑: "wozuihei",
  道具带师: "daojudaishi",
  白给带狙: "baigeidaiju",
  白银之剑: "baiyinzhijian",
  白银之爹: "baiyinzhidie",
  // 211 年北门夜袭：猹手下的两个掠夺者（原著没给名字）
  刀疤男: "daobanan",
  驼背: "tuobei",
  // 211 年花园街：黑蛇佣兵团的狙击手和 B 队队员
  卡尔: "kaer",
  杰里: "jieli",
  // 212 年五环线：商队领队和护卫
  钱莱: "qianlai",
  凯亚: "kaiya",
  // 212 年：巨蛋里的掠夺者头子、火炬外骨骼小队的另一位队长
  图斯: "tusi",
  迪米特: "dimite",
  // 猎鹰王国的王子兼元帅（212 年丰饶之都）
  威廉王子: "weilian",
  // 企业综合管理部副部长
  吴昌年: "wuchangnian",
  // 风暴兵团的玩家，扛 37mm 重骑枪
  坟头捉鬼: "fentouzhuogui",
  // 炎洞氏族的首领（213 年 20 号避难所外围）
  "博鲁多·炎洞": "boluduo",
  // 214 年苏拉克、天都：南方军团的万夫长、千夫长与号角号舰长，婆罗国的伊舍尔与杜姆特
  奥莱特: "aoleite",
  罗斯: "luosi",
  皮克利: "pikeli",
  彼得鲁克: "bideluke",
  约翰: "yuehan",
  // 860 章里还没报名字的号角号艇长，就是后来的约翰
  号角号艇长: "yuehan",
  伊舍尔: "isher",
  杜姆特: "dumute",
  // 211 年北郊：商人李斯特，血手氏族的十夫长獾和头目猹，中洲的掠夺者头目卡
  李斯特: "lisite",
  獾: "huan",
  猹: "cha",
  卡: "ka",
  // 211 年花园街：黑蛇佣兵团团长
  普里特: "pulite",
  // 211 年榆木区：企业第一开拓兵团后勤科科长
  李德: "lide",
  // 212 年五环线：乌仇手下的狙击手、贝特街的警卫队长
  沙齿: "shachi",
  余熊: "yuxiong",
  // 212 年 79 号避难所的管理者（死爪之母，也被称作大角鹿神）
  死爪之母: "sizhaozhimu",
  // 212 年丰饶之都：守城的温特亲王、猎鹰飞行员阿坎特
  温特亲王: "wente",
  阿坎特: "akante",
  // 213 年：建设兵团的比特、地精兵团的飞行员风清、礁石号舰长章若文、婆罗国的迪利普亲王、圣光骑士团团长
  比特: "bite",
  风清: "fengqing",
  章若文: "zhangruowen",
  迪利普亲王: "dilipu",
  圣光骑士团团长: "shengguangtuanzhang",
  // 风暴兵团的玩家星河（星河不入梦），落羽的老熟人
  星河: "xinghe",
  // 第 27 关（215 年拉格朗日空间站）：联盟的 AI 助手，以通讯像出场
  小柒: "xiaoqi",
  // 制作人要求补画的立绘：有原著原话的地方由本人说，暂时用不上的先放在这里备用
  // 211 年花园街：黑蛇佣兵团 C 队的机枪手
  朗伯特: "langbote",
  // 212 年：404 号避难所的警卫、商队护卫、香菱镇镇长、学院派来的研究员
  徐顺: "xushun",
  王忠: "wangzhong",
  吴涛: "wutao",
  杨凯: "yangkai",
  // 212 年：玩家西红柿炒蛋（体质系的厨子）、迷路萌新（感知系侦察兵）
  西红柿炒蛋: "xihongshi",
  迷路萌新: "milumengxin",
  // 212 年巨蛋：图斯手下的独眼昆可、401 号避难所的孙泽文教授；火炬外骨骼小队的泰德
  昆可: "kunke",
  孙泽文: "sunzewen",
  泰德: "taide",
  // 212 年西洲：牙氏族的哨兵灰狗、电视台营地的百夫长风吼
  灰狗: "huigou",
  风吼: "fenghou",
  // 212 年归墟：启蒙会的庄岚（脖子上有蜈蚣状的疤）和引路人；黑石：企业第 26 突击队的顾伟
  庄岚: "zhuanglan",
  引路人: "yinluren",
  顾伟: "guwei",
  // 212~213 年巨石城：民兵团的乔伊
  乔伊: "qiaoyi",
  // 213 年金加仑港：灰狼军的阿赖扬将军、万夫长马努
  阿赖扬: "alaiyang",
  马努: "manu",
  // 213 年沙洲岛警卫局局长杜门；死亡海岸：182 号研究所的托米勒、裁判庭的猎手、变种人百夫长
  杜门: "dumen",
  托米勒: "tuomile",
  猎手: "lieshou",
  变种人百夫长: "baifuzhang",
  // 214~215 年婆罗行省：婆罗国的约卡勒、梅塔尔，南方军团的卢比斯、伍尔夫和小兵昆西
  约卡勒: "yuekale",
  梅塔尔: "meitaer",
  卢比斯: "lubisi",
  伍尔夫: "wuerfu",
  昆西: "kunxi",
};

/** 不配立绘的系统播报 */
export const NARRATOR_SPEAKERS = new Set(["旁白", "全服公告"]);
