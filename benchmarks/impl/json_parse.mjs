const text = '{"items":[1,2,3,4,5,6,7,8,9,10],"name":"syntaxia benchmark","ok":true}';
let total = 0;
for (let i = 0; i < 2000; i += 1) {
  const data = JSON.parse(text);
  total += data.items.length + data.items[0];
}
console.log(total);
