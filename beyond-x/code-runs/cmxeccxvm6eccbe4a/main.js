// ایا ته د chat gpt غونې یو پرمختللي پروږرام جوړولو وړتیا لرې
// د چیټ جی پی ټي څربیرې د یو ساده ډول اعادې کولو لپاره جوړ شوی مثال

console.log('د چیټ جی پی ټي څربیرې برنامه پیل شوی.');
console.log('خپل संदेशونه وليکئ (ځلز شوي کلید چې مخکې ځلي پرېليکږي).');

const readline = require('readline');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

rl.setPrompt('تاسو: ');
rl.prompt();

rl.on('line', (input) => {
  const response = `چیټ: ${input}`;
  console.log(response);
  rl.prompt();
});