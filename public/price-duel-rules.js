function shuffle(items) {
  const result=[...items];
  for(let i=result.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [result[i],result[j]]=[result[j],result[i]];
  }
  return result;
}

export function startDuel(items) {
  const bag=shuffle(items);
  const first=bag.shift();
  if(!first)return null;
  const index=bag.findIndex(item=>item.price!==first.price);
  if(index<0)return null;
  return {pair:[first,bag.splice(index,1)[0]],bag,round:1,selected:null,correct:null,streak:0,best:0,points:0};
}

export function chooseItem(game,index) {
  if(game.selected!==null||![0,1].includes(index))return game;
  const correct=game.pair[index].price>game.pair[1-index].price;
  const streak=correct?game.streak+1:0;
  return {...game,selected:index,correct,streak,best:Math.max(game.best,streak),points:game.points+Number(correct)};
}

export function nextDuel(game,items) {
  if(game.selected===null)return game;
  const anchor=game.pair[game.selected],other=game.pair[1-game.selected];
  let bag=[...game.bag];
  const isCandidate=item=>item.id!==anchor.id&&item.id!==other.id&&item.price!==anchor.price;
  let index=bag.findIndex(isCandidate);
  if(index<0) {
    bag=shuffle(items);
    index=bag.findIndex(isCandidate);
  }
  if(index<0)return null;
  const pair=[...game.pair];
  pair[1-game.selected]=bag.splice(index,1)[0];
  return {...game,pair,bag,round:game.round+1,anchorId:anchor.id,correct:null,selected:null};
}
