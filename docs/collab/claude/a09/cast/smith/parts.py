"""掌柜（艾拉、莱恩共用一套演法）的眉、眼、嘴。正面补细，其余朝向沿用旧表情。"""
from strokes import *
def ella():
    v=old_view('ella_down'); s='s'
    v['eyes'].update(
     down=[fill(15,24,18,26,s),fill(19,25,20,26,s),fill(27,24,33,26,s),row(25,16,'mm'),row(25,29,'mmm'),row(27,15,'kkkkk'),row(27,27,'kkkkkk')],
     shut=[fill(15,24,18,30,s),fill(19,25,20,30,s),fill(27,24,33,30,s),row(27,15,'q...q'),row(28,15,'mkkkm'),row(27,27,'q....q'),row(28,27,'mkkkkm')],
     left=[slide(17,26,20,29,-1,0,'d8cfd0'),slide(28,27,31,29,-1,0,'d8cfd0')],
     right=[slide(16,26,19,29,1,0,'e9e0e0'),slide(28,27,31,29,1,0,'e9e0e0')],
     wide=[slide(15,24,19,25,0,-1,'f4ecec'),slide(28,24,32,25,0,-1,'f4ecec'),row(26,18,'k'),row(26,29,'kkk'),row(25,18,'k'),row(25,30,'k')])
    v['brow'].update(up=[row(21,15,'mmm'),row(22,15,'eee'),row(20,28,'mmmm'),row(21,27,'m')],knit=old_view('ella_down')['brow']['frown'],soft=[row(22,15,'mm.'),row(21,17,'m'),row(20,28,'.mm'),row(21,27,'m')])
    w=[o for o in v['mouth']['calm']][:3]
    v['mouth'].update(press=w+[row(35,22,'ooo'),row(36,22,'ddd')],breath=w+[row(35,22,'brb'),row(36,22,'ttt')],corner=w+[row(35,21,'qooo'),px('o',(25,34)),row(36,22,'ddd')],part=w+[row(34,22,'bbb'),row(35,21,'bbrbb'),row(36,22,'ttt')])
    return v
def ryan():
    v=old_view('ryan_down'); x='fcdaba'; R=dict(x=(252,218,186,255),l=(129,92,81,255),r=(153,123,107,255),P=(237,174,161,255),d=(64,24,30,255))
    v['eyes'].update(
     down=[fill(14,24,18,26,x),fill(19,25,20,26,x),fill(27,24,33,26,x),row(25,15,'rrrr',R),row(25,28,'rrrr',R),row(27,14,'kkkkkk'),row(27,27,'kkkkkk')],
     shut=[fill(14,24,18,29,x),fill(19,25,20,29,x),fill(26,24,33,29,x),row(27,14,'mkkkkm'),row(27,27,'mkkkkm'),row(26,14,'r....r',R),row(26,27,'r....r',R)],
     left=[slide(17,26,19,28,-1,0,'e8ecf0'),slide(28,27,31,28,-1,0,'e8ecf0')],
     right=[slide(16,26,18,28,1,0,'e8ecf0'),slide(28,27,30,28,1,0,'e8ecf0')],
     wide=[slide(15,24,19,25,0,-1,'f2f4f6'),slide(28,24,32,25,0,-1,'f2f4f6'),row(25,17,'kk'),row(26,17,'kk'),row(25,29,'kk'),row(26,28,'kkk')])
    v['brow'].update(up=[row(21,14,'ddd',R),row(22,14,'xxxx',R),row(20,29,'ddd',R),row(21,28,'d',R),row(22,26,'xxxxx',R)],knit=v['brow']['frown'],soft=[row(21,16,'dd',R),row(22,14,'dd',R),row(21,27,'dd',R),row(22,29,'ddd',R)])
    w=v['mouth']['calm'][:2]
    v['mouth'].update(press=w+[row(34,22,'lll',R),row(35,22,'PPP',R)],breath=w+[row(34,22,'brb'),row(35,22,'ttt')],corner=w+[row(34,21,'rlll',R),px('815c51',(25,33)),row(35,22,'PPP',R)],part=w+[row(33,22,'bbb'),row(34,21,'bbrbb'),row(35,22,'ttt')])
    return v
VIEWS=dict(ella_down=ella(),ryan_down=ryan(),**{k:old_view(k) for k in ('ella','ella_side','ryan','ryan_side')})
