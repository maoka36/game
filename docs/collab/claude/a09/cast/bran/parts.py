"""布兰的眉、眼、嘴。"""
from strokes import *
def down():
    v=old_view('bran_down'); I='I'
    m=v['mouth']['calm'][:1]+[row(32,28,'IIIIIIIII'),row(33,27,'n.........n')]
    v['eyes'].update(
     down=[fill(26,22,30,23,I),fill(35,22,40,23,I),row(24,26,'kkkkk'),row(24,35,'kkkkkk'),row(22,27,'PPP'),row(22,36,'PPPP')],
     shut=[fill(26,22,30,26,I),fill(35,22,40,26,I),row(25,26,'mkkkm'),row(25,35,'mkkkkm'),row(24,26,'P...P'),row(24,35,'P....P')],
     left=[slide(27,23,29,25,-1,0,'eae8ee'),slide(36,23,38,25,-1,0,'eae8ee')],
     right=[slide(27,23,29,25,1,0,'eae8ee'),slide(37,23,39,25,1,0,'eae8ee')],
     wide=[slide(26,22,30,22,0,-1,'eae8ee'),slide(36,22,40,22,0,-1,'eae8ee')])
    b=v['brow']; b.update(up=[('move',25,18,30,20,0,-1,I),('move',34,17,41,21,0,-1,I)],knit=[('move',25,18,30,20,0,1,I),('move',35,17,41,20,0,1,I)],flat=[],soft=[('move',25,18,27,20,0,1,I),('move',28,18,30,20,0,-1,I),('move',38,17,41,20,0,1,I),('move',34,17,37,20,0,-1,I)])
    v['mouth'].update(press=m+[row(32,30,'kkkkk')],corner=m+[row(32,29,'kkkkkk'),row(31,35,'kk')],breath=m+[row(32,31,'bbb'),row(33,31,'brb')],hide=m+[row(32,30,'kkkk'),row(31,34,'k'),row(33,29,'k')])
    return v
VIEWS=dict(bran_down=down(),bran=old_view('bran'),bran_side=old_view('bran_side'))
