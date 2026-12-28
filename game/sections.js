;(() => {
  'use strict'
  const shelves = {
    鲜食便当: {
      鸡鸭饭: 'b01 b06 b17 b26 b38 b48 b58',
      猪牛饭: 'b02 b03 b10 b16 b29 b33 b34',
      鱼鲜饭: 'b04 b05 b12 b15 b35 b39 b62',
      素食饭: 'b07 b08 b09 b11 b19 b20 b31 b57 b59 b60 b61 b63',
      面饺粉: 'b13 b14 b27 b36 b41 b42 b43 b44 b45',
      粥与点心: 'b18 b21 b22 b23 b28 b46 b47 b55 b56',
      轻食西餐: 'b30 b37 b49 b50 b51 b52 b53 b54',
      工友套餐: 'b24 b25 b32 b40 b64',
    },
    果蔬: {
      叶菜: 'f21 f22 f23 f49 f51 f59 f62 f139 f140 f141 f142 f143 f154 f155 f158',
      茄果瓜类: 'f18 f19 f20 f40 f42 f56 f61 f64 f146 f147 f148 f150 f151 f152 f153 f160',
      根茎: 'f08 f17 f39 f50 f52 f58 f63 f83 f103 f104 f144 f145 f149 f156',
      菌菇芽菜: 'f24 f57 f80 f135 f136 f137 f138',
      葱姜香草: 'f38 f41 f53 f54 f60 f157 f159',
      柑橘柚: 'f25 f164 f165 f170',
      鲜果: 'f26 f27 f28 f161 f162 f163 f166 f167 f168 f171',
      鲜切果盘: 'f169 f172',
    },
    肉蛋水产: {
      禽畜肉: 'f33 f34 f35 f68 f69 f121 f122 f123 f124 f125 f126',
      鸡蛋鹌鹑蛋: 'f11 f37 f65 f66 f116',
      鲜鱼: 'f36 f127 f128 f129 f131',
      虾贝鱿鱼: 'f16 f55 f130 f132',
      卤味熟肉: 'f09 f12 f73 f117 f118 f119 f120',
      豆制品: 'f13 f14 f77 f78 f173 f174 f175 f176 f177 f178',
    },
    速冻: {
      禽肉鱼虾: 'f67 f70 f71 f72 f133 f134',
      蔬菜豆品: 'f79 f81 f194 f195',
      水饺面点: 'f74 f75 f76 f191 f192 f193',
    },
    粮油调味: {
      米与杂粮: 'f48 f93 f94 f95 f96 f105 f106 f107',
      熟食主粮: 'f01 f02 f04 f05 f06 f101 f102 f108',
      面条意面: 'f07 f97 f98 f99 f100 f109 f110 f111 f112',
      米粉粉丝: 'f47 f113 f114',
      调味酱: 'f31 f46 f87 f88 f89 f92 f115 f186 f196 f197 f198 f199',
      油醋酱油: 'f43 f44 f85 f86 f91 f200',
      盐与香料: 'f45 f84 f90',
      佐餐小菜: 'f187 f188 f189 f190',
    },
    方便速食: {
      干拌面: 'n01 n02 n03 n04 n14 n15 n19 n26 n29 n43 n44 n45 n49 n50 n56 n62 n63',
      袋装汤面:
        'n05 n06 n07 n08 n09 n10 n12 n17 n21 n24 n30 n32 n33 n34 n35 n36 n37 n38 n46 n51 n54 n55 n58 n61 n64',
      杯碗面: 'n13 n16 n20 n25 n27 n28 n31 n42 n47 n48 n53',
      速食粉丝: 'n11 n18 n22 n23 n39 n40 n41 n52 n57 n59 n60',
      鱼肉罐头: 'f10 s55 s56 s146 s147 s148',
      豆蔬罐头: 'f15 f82 f179 f180 s60',
      八宝粥罐头: 's58 s59 s61 s150 s151 s152',
      水果罐头: 's57 s149',
    },
    面包熟食: {
      吐司餐包: 's15 s28 s29 s30 s33 s36 s105 s106 s107 s108',
      中式面点: 's26 s27 s109 s110 s111',
      糕点: 's31 s32 s34 s35 s53 s101 s102 s103 s104 s113',
      三明治汉堡: 's74 s75 s76 s112 s114 s115 s116 s117',
      饭团沙拉: 's13 s118 s119 s120 s121 s122',
      卤味小吃: 's62 s64 s65 s66 s67 s68 s141 s142 s143',
      关东煮: 's69 s70 s71 s72',
    },
    零食: {
      饼干曲奇: 's01 s02 s06 s37 s38 s40 s77 s78 s79 s80 s81',
      膨化海苔: 's07 s08 s25 s52 s83 s84 s85 s86 s87 s88 s89 s90 s91 s92',
      糖巧果冻: 's05 s12 s51 s54 s93 s94 s95 s98 s99 s100 s133',
      坚果炒货: 's03 s04 s41 s42 s43 s44 s127 s128 s129 s130 s131 s132',
      蜜饯果干: 's45 s46 s47 s48 s49 s50 s73 s134 s135 s136 s137 s138 s139',
      肉干鱼干: 's09 s10 s14 s63 s140 s144 s145',
      能量棒: 's11 s24 s82',
    },
    乳品冲调: {
      鲜奶牛乳: 'f30 v27 v28 v79 v80 v81',
      酸奶甜品: 'f29 f184 s96 s97 s124 s125 s126 v30 v82 v83',
      黄油奶酪: 'f181 f182 f183 f185 s123',
      冲饮麦片: 'f03 s39 v45 v46 v47 v48',
      营养冲剂: 'f32 d41 d42 d43 d44',
    },
    酒水饮料: {
      水: 's18 v01 v02 v03 v04 v49 v50 v51 v52',
      茶饮: 's16 v05 v06 v07 v08 v09 v38 v39 v60 v61 v62 v63 v64 v65 v77',
      果蔬汁: 's17 s21 s22 v19 v20 v21 v22 v23 v24 v66 v67 v68 v69 v70 v71 v72',
      碳酸汽水: 's20 v14 v15 v16 v17 v18 v53 v54 v55 v56 v57 v58 v59',
      奶茶: 'v10 v11 v12 v13 v73 v74 v75 v76',
      咖啡: 's23 v31 v32 v33 v34 v85 v86 v87 v88 v89',
      植物饮品: 's19 v25 v26 v29 v78 v84',
      能量运动: 'v35 v36 v37 v90 v91',
      麦芽饮品: 'v40 v92',
      低度酒: 'v41 v42 v43 v44 v93 v94 v95 v96',
    },
    清洁个护: {
      纸巾湿巾: 'd01 d21 d22 d36 d67',
      洗护清洁: 'd07 d09 d23 d24 d26 d27 d28 d62 d63 d65 d66 d70',
      口腔清洁: 'd59 d60 d61',
      随身护理: 'd57 d58 d64',
    },
    衣物鞋袜: {
      手足保暖: 'd12 d25 d40 d45 d46 d53 d54',
      贴身衣物: 'd47 d48 d51 d52',
      防雨防滑: 'd49 d50',
      取暖用品: 'd06 d55',
    },
    厨房用品: {
      杯壶餐盒: 'd02 d10 d11 d31 d32 d33 d37 d87 d88',
      炉具与燃料: 'd13 d14 d15 d16 d17 d18 d19',
      保鲜收纳: 'd03 d04 d20 d29 d30 d85 d86',
      清洗用品: 'd34 d35 d38',
    },
    车居工具: {
      车辆养护: 'd39 d73 d74 d76 d77 d78 d79',
      防潮晾晒: 'd05 d68 d69 d71 d72',
      内饰配件: 'd56 d75 d84',
      电源照明: 'd08 d80 d81 d82 d83',
    },
  }
  const byId = new Map()
  for (const [department, group] of Object.entries(shelves)) {
    for (const [aisle, ids] of Object.entries(group)) {
      const record = Object.freeze({ department, aisle })
      for (const id of ids.split(' ')) {
        if (byId.has(id)) throw Error('重复的货架编号 ' + id)
        byId.set(id, record)
      }
    }
  }
  const section = (item) => byId.get(typeof item === 'string' ? item : item?.id)
  globalThis.Sections = Object.freeze({
    section,
    count: byId.size,
    departments: Object.freeze(Object.keys(shelves)),
  })
})()
