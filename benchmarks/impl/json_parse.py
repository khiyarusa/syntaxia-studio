import json

text = '{"items":[1,2,3,4,5,6,7,8,9,10],"name":"syntaxia benchmark","ok":true}'
total = 0
for _ in range(2000):
    data = json.loads(text)
    total += len(data["items"]) + data["items"][0]
print(total)
