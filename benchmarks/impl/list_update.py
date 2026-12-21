xs = [0] * 100
total = 0
for i in range(5000):
    k = i % 100
    xs[k] = xs[k] + 1
    total += xs[k]
print(total)
