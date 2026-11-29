// Gemeinsame Modellliste für das Spiel (index.html) und die Asset-Übersicht (assets.html)
const SN='models/Stylized_Nature_MegaKit/', RTS='models/Ultimate_Fantasy_RTS/', CM='models/Cute_Animated_Monsters_Pack/', CR='models/Ultimate_Crops_Pack/', FB='models/Farm_Buildings_Pack/';

// key: [Datei, Normierung {h: Zielhöhe | w: Zielbreite}, Gruppe, Verwendung, Art der Darstellung]
export const MODELS={
 mush:[CM+'Mushroom.glb',{h:.72},'Wesen','Sprösslinge (animiert)','Klon je Wesen'],
 moos:[CM+'Tree.glb',{h:.85},'Wesen','Moosler (animiert)','Klon je Wesen'],
 storage:[RTS+'Storage_FirstAge_Level1.glb',{w:1.9},'Gebäude','Lager','Klon'],
 house1:[RTS+'Houses_FirstAge_1_Level1.glb',{w:1.45},'Gebäude','Holzfäller, Sammler, Wohnstube-Etage','Klon'],
 house2:[RTS+'Houses_FirstAge_2_Level1.glb',{w:1.45},'Gebäude','Förster, Wohnstube-Etage','Klon'],
 farm:[RTS+'Farm_FirstAge_Level1_Wheat.glb',{w:1.95},'Gebäude','Bauernhof','Klon'],
 mill:[RTS+'Windmill_FirstAge.glb',{w:1.6},'Gebäude','Mühle','Klon'],
 market:[RTS+'Market_FirstAge_Level1.glb',{w:1.8},'Gebäude','Sägewerk','Klon'],
 well:[FB+'Well.glb',{w:1.2},'Gebäude','Brunnen','Klon'],
 logs:[RTS+'Logs.glb',{w:.75},'Requisiten','Holzstapel, Baustellen','Klon'],
 crate:[RTS+'Crate.glb',{h:.3},'Requisiten','Bäckerei-Etage','Klon'],
 barrel:[RTS+'Barrel.glb',{h:.38},'Requisiten','Sammler, Bäckerei-Etage','Klon'],
 berry:[CR+'BushBerries_Crop.glb',{h:.7},'Natur','Beeren-Schicht (ungenutzt, Beeren sind eigene Kugeln)','nur geladen'],
 berryH:[CR+'BushBerries_Harvested.glb',{h:.7},'Natur','Beerenbusch (mit/ohne Beeren)','Instanzen'],
 tree1:[SN+'CommonTree_1.gltf',{h:3.4},'Natur','Wald, Hüttenbaum-Krone','Instanzen'],
 tree2:[SN+'CommonTree_2.gltf',{h:3.2},'Natur','Wald','Instanzen'],
 tree3:[SN+'CommonTree_3.gltf',{h:3.6},'Natur','Wald, Großbaum-Krone, Hüttenbaum-Krone','Instanzen'],
 tree4:[SN+'CommonTree_4.gltf',{h:3.3},'Natur','Wald, Hüttenbaum-Krone','Instanzen'],
 pine1:[SN+'Pine_1.gltf',{h:4},'Natur','Wald, Waldrand','Instanzen'],
 pine3:[SN+'Pine_3.gltf',{h:3.8},'Natur','Wald, Waldrand','Instanzen'],
 twisted:[SN+'TwistedTree_1.gltf',{h:3.2},'Natur','Wald (Blätter umgefärbt)','Instanzen'],
 bush:[SN+'Bush_Common.gltf',{h:.7},'Natur','Deko, Park-Etage (Blätter umgefärbt)','Instanzen'],
 bushF:[SN+'Bush_Common_Flowers.gltf',{h:.7},'Natur','Deko, Parks','Instanzen'],
 flower3:[SN+'Flower_3_Group.gltf',{h:.32},'Natur','Deko, Parks','Instanzen'],
 flower4:[SN+'Flower_4_Group.gltf',{h:.32},'Natur','Deko, Parks','Instanzen'],
 mushC:[SN+'Mushroom_Common.gltf',{h:.22},'Natur','Deko, Parks','Instanzen'],
 mushL:[SN+'Mushroom_Laetiporus.gltf',{h:.28},'Natur','Deko, Park-Etage','Instanzen'],
 rock1:[SN+'Rock_Medium_1.gltf',{h:.45},'Natur','Deko','Instanzen'],
 rock2:[SN+'Rock_Medium_2.gltf',{h:.4},'Natur','Deko','Instanzen'],
 fern:[SN+'Fern_1.gltf',{h:.45},'Natur','Deko, Förster','Instanzen'],
 grass:[SN+'Grass_Common_Tall.gltf',{h:.35},'Natur','Deko','Instanzen'],
 clover:[SN+'Clover_1.gltf',{h:.14},'Natur','Deko','Instanzen'],
};
export const BARK=SN+'Textures/Bark_NormalTree.png';
