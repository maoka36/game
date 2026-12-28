"""量两扇新门换画面前后的脚位和人高：python measure.py doorshots目录 输出.md。量法原样借第七轮 halls/tools/measure.py，只换门的名字"""
import os; Q=os.path.dirname(os.path.abspath(__file__))+'/../../halls/tools/measure.py'; __file__=os.path.abspath(Q); s=open(Q,encoding='utf8').read(); a=s.index("NAME={"); b=s.index("}",a)+1
exec(compile(s[:a]+"NAME={'front-in':'前店 进','front-out':'前店 出','tavern-in':'酒馆 进','tavern-out':'酒馆 出'}"+s[b:],Q,'exec'))
