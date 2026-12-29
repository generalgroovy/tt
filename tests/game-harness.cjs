exports.loadGame = async () => {
  const { Game } = await import('../src/game.js');
  const game = new Game({style:{}}, {hidden:true});
  game.newRun();
  game.blocks = [];
  game.previews = [];
  game.notes = [];
  game.dialogue = null;
  game.targetBlocks = () => 0;
  return game;
};
