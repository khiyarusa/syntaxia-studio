# Cookbook — Salam

Every example below is executed while the docs are generated; the shown output comes from a real run.

## Hello world

Your first program prints a friendly message.

```text
چاپ("Hello, Salam!")
```

**Output**

```text
Hello, Salam!
```

## Variables

Store a value in a named box and print it.

```text
بگذار x = 2
چاپ(x)
```

**Output**

```text
2
```

## Decisions

Run one branch when a condition is true and another otherwise.

```text
اگر 2 < 3
  چاپ("yes")
وگرنه
  چاپ("no")
```

**Output**

```text
yes
```

## Loops

Count from 1 to 3 with a loop.

```text
بگذار i = 1
تا i <= 3
  چاپ(i)
  i = i + 1
```

**Output**

```text
1
2
3
```

## Functions

Package a calculation in a function and call it.

```text
کار add(a, b)
  برگرد a + b
چاپ(add(2, 3))
```

**Output**

```text
5
```

## Math pack

Use the Math library pack to take an absolute value.

```text
چاپ(abs(-5))
```

**Output**

```text
5
```

## Strings pack

Use the Strings library pack to change letter case.

```text
چاپ(upper("hello"))
```

**Output**

```text
HELLO
```

