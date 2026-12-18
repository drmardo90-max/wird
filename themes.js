/* Shared mood themes for HIFZ and WIRD (same set in both apps). l = light theme */
self.THEMES = [
 {k:'dark',n:'أسود وذهبي',d:'الأساسي: فخم وهادئ',bg:'#090807',panel:'#15120d',field:'#1b1711',ink:'#f4ead2',mute:'#c9b88f',acc:'#d9b44a',acc2:'#f0d27a',accd:'#7d6528',line:'#3d331f',track:'#2c271d',on:'#0b0906',page:'#0f0d09',ptext:'#f3e7c7',hl:'#4d3c10',mask:'#3a3120',sel:'#33291a',weak:'#e8735c'},
 {k:'green',n:'أخضر المدينة',d:'سكينة وطمأنينة',bg:'#06140f',panel:'#0c2219',field:'#112b20',ink:'#e9f2e4',mute:'#a8c3a6',acc:'#d4af37',acc2:'#ecd27a',accd:'#6f5c22',line:'#1f3d2f',track:'#183327',on:'#08140e',page:'#0a1c14',ptext:'#eef3e2',hl:'#3a4f1a',mask:'#1e3a2c',sel:'#173326',weak:'#ef8a6f'},
 {k:'night',n:'كحلي الليل',d:'لقيام الليل وتركيز المساء',bg:'#070b16',panel:'#0e1628',field:'#131d33',ink:'#e8edf7',mute:'#9fb0cf',acc:'#c9a95a',acc2:'#e6cd8a',accd:'#5e5130',line:'#22304d',track:'#1a2640',on:'#0a0f1c',page:'#0b1222',ptext:'#eef1f8',hl:'#33406a',mask:'#1d2945',sel:'#182440',weak:'#f08a7a'},
 {k:'teal',n:'فيروزي هادئ',d:'صفاء ونشاط',bg:'#061214',panel:'#0c2226',field:'#10292e',ink:'#e6f4f2',mute:'#93c2bc',acc:'#4fc3b5',acc2:'#8de0d4',accd:'#22665e',line:'#1d3c40',track:'#173236',on:'#04110f',page:'#08191c',ptext:'#e9f6f3',hl:'#185550',mask:'#193a3c',sel:'#133236',weak:'#f2876f'},
 {k:'maroon',n:'عنابي وذهبي',d:'دفء ووقار',bg:'#14070a',panel:'#241015',field:'#2c141a',ink:'#f6e9e4',mute:'#cfa9a1',acc:'#d8a657',acc2:'#efc98a',accd:'#6e4c22',line:'#44222a',track:'#351a20',on:'#160809',page:'#1b0b0f',ptext:'#f7ebe2',hl:'#5e3020',mask:'#3d1f25',sel:'#33191e',weak:'#ff8f7a'},
 {k:'violet',n:'بنفسجي الفجر',d:'هدوء ما قبل الفجر',bg:'#0f0b17',panel:'#1a1427',field:'#20192f',ink:'#f0eaf7',mute:'#b8aacd',acc:'#b99be0',acc2:'#d9c6f2',accd:'#574872',line:'#32284a',track:'#271f3a',on:'#120c1b',page:'#140f1f',ptext:'#f2edf8',hl:'#44346a',mask:'#2a2240',sel:'#241c37',weak:'#f28b82'},
 {k:'slate',n:'رمادي هادئ',d:'بسيط ومريح للعين',bg:'#121417',panel:'#1b1e22',field:'#22262b',ink:'#eceae5',mute:'#a9a8a2',acc:'#c8b48a',acc2:'#e2d3ad',accd:'#5e5543',line:'#33373d',track:'#2a2e33',on:'#121417',page:'#16191c',ptext:'#efede8',hl:'#4a4433',mask:'#30343a',sel:'#2a2d31',weak:'#ec8a72'},
 {k:'ivory',n:'عاجي (ورق المصحف)',d:'كالمصحف الورقي',l:1,bg:'#f2e9d0',panel:'#fbf5e4',field:'#fffaf0',ink:'#2b1f0b',mute:'#7a6640',acc:'#a8791f',acc2:'#7f5b12',accd:'#d8c08a',line:'#e0d0a8',track:'#eadfc3',on:'#ffffff',page:'#fbf4e1',ptext:'#17120a',hl:'#f3dc93',mask:'#e8dcbc',sel:'#efe4c4',weak:'#c0392b'},
 {k:'light',n:'أبيض وذهبي',d:'نهاري وواضح',l:1,bg:'#ffffff',panel:'#fbf6e9',field:'#ffffff',ink:'#3a2a0c',mute:'#8c7442',acc:'#b8892b',acc2:'#8a6416',accd:'#dcc387',line:'#e8d9b0',track:'#f3ead3',on:'#ffffff',page:'#ffffff',ptext:'#111111',hl:'#f5e6c4',mask:'#ece0c2',sel:'#f6edd8',weak:'#c0392b'},
 {k:'sky',n:'سماوي فاتح',d:'خفيف ومنعش للنهار',l:1,bg:'#f1f6fb',panel:'#ffffff',field:'#ffffff',ink:'#13263d',mute:'#5a6f88',acc:'#2f6fa8',acc2:'#1d4f80',accd:'#b9cfe6',line:'#d6e2ef',track:'#e4edf6',on:'#ffffff',page:'#ffffff',ptext:'#0e1a2b',hl:'#d3e5f8',mask:'#e1e9f2',sel:'#e8f0f8',weak:'#c0392b'}
];
self.themeOf = k => self.THEMES.find(t => t.k === k) || self.THEMES[0];
/* small preview card used by both pickers */
self.themeSwatch = (t, on) => '<button class="thm' + (on ? ' on' : '') + '" data-thm="' + t.k + '" style="background:' + t.bg + ';color:' + t.ink + ';border-color:' + (on ? t.acc : t.line) + '">' +
  '<span class="thp" style="background:' + t.page + ';border-color:' + t.acc + '"><i style="background:' + t.ptext + '"></i><i style="background:' + t.ptext + ';width:70%"></i><i style="background:' + t.acc + ';width:40%"></i></span>' +
  '<b style="color:' + t.acc2 + '">' + t.n + '</b><small style="color:' + t.mute + '">' + t.d + '</small></button>';
self.THEME_CSS = '.thms{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;width:100%}' +
  '.thm{display:flex;flex-direction:column;align-items:stretch;gap:3px;padding:8px;border:2px solid;border-radius:14px;cursor:pointer;text-align:start;font:inherit}' +
  '.thm.on{box-shadow:0 0 0 2px currentColor inset}.thm b{font-size:16px}.thm small{font-size:13px;font-weight:500}' +
  '.thp{display:flex;flex-direction:column;gap:4px;border:1px solid;border-radius:6px;padding:7px 8px;height:46px;justify-content:center}.thp i{display:block;height:4px;border-radius:2px;width:100%}';
