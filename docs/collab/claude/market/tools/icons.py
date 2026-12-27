"""路牌上的三个小图：面包圈、铜壶、青绿小灯。重绘不写字，牌面由这里点像素。board 是牌面中心（按灰模）"""
ART=dict(
bread=(["..####..",".######.","###..###","##....##","###..###",".######.","..####.."],(150,84,32),(222,160,78)),
kettle=(["...##....","..#..#...",".######.#","########.","#######..",".#####...",".#####..."],(246,196,128),(255,232,186)),
lamp=(["..##..",".####.","######",".#..#.",".#..#.",".####.","..##.."],(16,52,58),(255,228,130)))
def put(im,cx,cy,k):
    rows,d,l=ART[k]; h,w=len(rows),len(rows[0])
    for j,r in enumerate(rows):
        for i,c in enumerate(r):
            x,y=cx-w//2+i,cy-h//2+j
            if c=='#' and 0<=x<im.shape[1] and 0<=y<im.shape[0] and im[y,x,3]: im[y,x,:3]=l if (j<3 and k!='lamp') else d
            elif k=='lamp' and 1<i<4 and j in (3,4): im[y,x,:3]=l
def sign(im,q,at=None):
    for k,(dx,dy) in (at or {}).items(): put(im,q['ax']+dx,q['ay']+dy,k)
