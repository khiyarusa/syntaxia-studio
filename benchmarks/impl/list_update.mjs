const xs = new Array(100).fill(0);
let total = 0;
for (let i = 0; i < 5000; i += 1) {
  const k = i % 100;
  xs[k] = xs[k] + 1;
  total += xs[k];
}
console.log(total);
