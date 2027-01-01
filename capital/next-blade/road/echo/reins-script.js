// Left hand first, just as at the shield fitting. No contract is signed here.
export function reinsScript({late}={}) {
  return [
    {shot:'reins-door',who:'艾琳',text:'掌柜的，我把人带来啦。这是白羽的莉雅。',seconds:3.25,
      sounds:[[.14,'bell'],[.45,'bell'],[.94,'step'],[1.38,'step']]},
    {shot:'reins-paper',who:'莉雅',text:'她说你会先看客人的左手，还真是。',seconds:3.5,
      sounds:[[.52,'pencil'],[.92,'cloth'],[1.32,'wood'],[2.39,'scratch']]},
    {shot:'reins-mark',who:'莉雅',
      text:(late?'我还得押下一趟车':'我护车过西桥')+'，左手得攥着缰绳。给我打一把右手能使的剑吧。',
      seconds:4.25,sounds:[[.25,'page'],[1.38,'scratch'],[1.91,'scratch'],[2.45,'scratch']]},
  ];
}
