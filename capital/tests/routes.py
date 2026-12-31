"""Keyboard routes shared by the full world and the single-chapter test."""
from pathlib import Path

src = Path(__file__).resolve().parent.parent


def drives(page):
    def js(file): return (src/file).read_text().replace("export ","")
    page.evaluate("""() => {
      const market = ("""+js("market/market.json")+""");
      const rooms = {...("""+js("halls/rooms.json")+""").rooms,...market.rooms};
    """+js("royal/play/scene.js")+js("market/play/extend.js")+"""
    const extended = extend({FLOOR,BLOCK,SPOTS,FOLK,LIGHTS,EDGE,SMOKE,sideOf,camLimit,zone},market);
    { const sideOf = extended.sideOf;
      const onRoom = (room,x,y)=>room.floor.some(q=>inside(q,x,y))&&!room.block.some(q=>inside(q,x,y));
    """+js("tests/drive.js")+"\n}}")
