import { getActiveQuizNodeSlug, normalizeQuizNodeSlug } from './quizNodes.js';
import { validateFillBlankQuestion } from './questionValidation.js';

const CUSTOM_FILL_BLANK_STORAGE_KEY = 'quiz_custom_fill_blank_v1';

const isBrowser = () => typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';

const readLocalCustomFillBlankQuestions = () => {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_FILL_BLANK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((question, index) => {
      try {
        validateFillBlankQuestion(question, index);
        return true;
      } catch (error) {
        console.warn('Skipping invalid custom fill-blank question from storage:', error.message);
        return false;
      }
    });
  } catch {
    return [];
  }
};

const writeLocalCustomFillBlankQuestions = (questions) => {
  if (!isBrowser()) return questions;
  window.localStorage.setItem(CUSTOM_FILL_BLANK_STORAGE_KEY, JSON.stringify(questions));
  return questions;
};

const mergeById = (items) => {
  const byId = new Map();
  for (const item of items) {
    if (!item?.id) continue;
    byId.set(String(item.id), item);
  }
  return Array.from(byId.values());
};

export const fillBlankQuestions = {
  beginner: [
    {
      id: 'fb-b1',
      category: 'objects',
      codeSnippet: "const person = {\n  name: 'John', age: 50\n};",
      instruction: {
        en: "Insert the missing parts to alert 'John is 50'.",
        ka: "ჩაწერეთ გამოტოვებული ნაწილები, alert-მა 'John is 50' გამოიტანოს.",
        ru: "Вставьте недостающие части, чтобы alert вывел 'John is 50'.",
      },
      template: "alert( {{0}} . {{1}} + ' ' + {{2}} + ' ' + person. {{3}} );",
      answers: ['person', 'name', 'is', 'age'],
      wordBank: ['age', 'person', 'John', '.', '50', '[age]', 'is', 'object', 'const', 'Person', 'name'],
      explanation: {
        en: "person.name returns 'John', combined with 'is' and person.age (50).",
        ka: "person.name აბრუნებს 'John'-ს, 'is' და person.age (50) ერთად აკეთებს შედეგს.",
        ru: "person.name возвращает 'John', вместе с 'is' и person.age (50).",
      },
    },
    {
      id: 'fb-b2',
      category: 'variables',
      codeSnippet: "// Declare a block-scoped variable",
      instruction: {
        en: "Complete the code to declare a block-scoped variable 'x' with value 5.",
        ka: "შეავსეთ კოდი ბლოკ-სკოუპიანი ცვლადი 'x' = 5 გამოსაცხადებლად.",
        ru: "Завершите объявление переменной 'x' с блочной областью видимости.",
      },
      template: "{{0}} {{1}} = {{2}};",
      answers: ['let', 'x', '5'],
      wordBank: ['let', 'var', 'const', 'x', 'y', '5', '0', 'function', '==', '=>'],
      explanation: {
        en: "'let' creates block-scoped variables, unlike 'var' which is function-scoped.",
        ka: "'let' ქმნის ბლოკ-სკოუპიან ცვლადებს, 'var'-ისგან განსხვავებით.",
        ru: "'let' создаёт переменные с блочной областью видимости.",
      },
    },
    {
      id: 'fb-b3',
      category: 'functions',
      codeSnippet: "// Arrow function that squares a number",
      instruction: {
        en: "Complete the arrow function that squares a number.",
        ka: "შეავსეთ arrow ფუნქცია, რომელიც რიცხვს კვადრატში სვამს.",
        ru: "Завершите стрелочную функцию, возводящую число в квадрат.",
      },
      template: "const square = ({{0}}) {{1}} n * {{2}};",
      answers: ['n', '=>', 'n'],
      wordBank: ['=>', 'n', 'x', 'return', '**', '*', '2', '=', 'function', 'square'],
      explanation: {
        en: "Arrow functions use (param) => expression syntax. n * n squares the number.",
        ka: "Arrow ფუნქციები იყენებენ (param) => expression სინტაქსს.",
        ru: "Стрелочные функции используют синтаксис (param) => expression.",
      },
    },
    {
      id: 'fb-b4',
      category: 'arrays',
      codeSnippet: "const fruits = ['apple', 'banana', 'cherry'];",
      instruction: {
        en: "Complete the code to get the length of the array.",
        ka: "შეავსეთ კოდი მასივის სიგრძის მისაღებად.",
        ru: "Завершите код для получения длины массива.",
      },
      template: "const len = {{0}} . {{1}} ;",
      answers: ['fruits', 'length'],
      wordBank: ['fruits', 'length', 'size', 'count', 'arr', '.', 'push', 'slice', 'array', '3'],
      explanation: {
        en: "The .length property returns the number of elements in an array.",
        ka: ".length თვისება აბრუნებს მასივში ელემენტების რაოდენობას.",
        ru: "Свойство .length возвращает количество элементов в массиве.",
      },
    },
    {
      id: 'fb-b5',
      category: 'loops',
      codeSnippet: "// Loop from 0 to 4",
      instruction: {
        en: "Complete the for loop to iterate 5 times.",
        ka: "შეავსეთ for ციკლი 5-ჯერ გასამეორებლად.",
        ru: "Завершите цикл for для 5 итераций.",
      },
      template: "for ( {{0}} i = 0; i < {{1}} ; {{2}} ) { }",
      answers: ['let', '5', 'i++'],
      wordBank: ['let', 'var', '5', '4', '10', 'i++', 'i--', 'i+=1', 'const', 'i'],
      explanation: {
        en: "'let i = 0' initializes the counter, i < 5 sets the limit, i++ increments each time.",
        ka: "'let i = 0' ინიციალიზებს, i < 5 ადგენს ლიმიტს, i++ ზრდის.",
        ru: "'let i = 0' инициализирует счётчик, i < 5 — условие, i++ — шаг.",
      },
    },
  ],
  intermediate: [
    {
      id: 'fb-m1',
      category: 'arrays',
      codeSnippet: "const nums = [1, 2, 3, 4, 5];",
      instruction: {
        en: "Complete the code to double each number using map().",
        ka: "შეავსეთ კოდი, map()-ით თითოეული რიცხვი გააორმაგოთ.",
        ru: "Завершите код для удвоения каждого числа через map().",
      },
      template: "const doubled = nums . {{0}} ( {{1}} => {{2}} * 2 );",
      answers: ['map', 'n', 'n'],
      wordBank: ['map', 'filter', 'forEach', 'reduce', 'n', 'x', 'num', '*', '+', '2'],
      explanation: {
        en: "map() creates a new array by applying a function to each element.",
        ka: "map() ქმნის ახალ მასივს თითოეულ ელემენტზე ფუნქციის გამოყენებით.",
        ru: "map() создаёт новый массив, применяя функцию к каждому элементу.",
      },
    },
    {
      id: 'fb-m2',
      category: 'dom',
      codeSnippet: "// Select element by ID and change text",
      instruction: {
        en: "Complete the code to get an element by ID and set its text.",
        ka: "შეავსეთ კოდი ID-ით ელემენტის მისაღებად და ტექსტის დასაყენებლად.",
        ru: "Завершите код для получения элемента по ID и установки текста.",
      },
      template: "document . {{0}} ( 'myId' ) . {{1}} = 'Hello';",
      answers: ['getElementById', 'textContent'],
      wordBank: ['getElementById', 'querySelector', 'textContent', 'innerHTML', 'innerText', 'getElement', 'value', 'style', 'id'],
      explanation: {
        en: "getElementById() selects by ID, textContent safely sets text content.",
        ka: "getElementById() ირჩევს ID-ით, textContent უსაფრთხოდ ადგენს ტექსტს.",
        ru: "getElementById() выбирает по ID, textContent безопасно устанавливает текст.",
      },
    },
    {
      id: 'fb-m3',
      category: 'events',
      codeSnippet: "const btn = document.querySelector('#btn');",
      instruction: {
        en: "Complete the code to add a click event listener.",
        ka: "შეავსეთ კოდი click ივენთ ლისენერის დასამატებლად.",
        ru: "Завершите код для добавления обработчика клика.",
      },
      template: "btn . {{0}} ( '{{1}}' , () => { console.log('clicked'); } );",
      answers: ['addEventListener', 'click'],
      wordBank: ['addEventListener', 'removeEventListener', 'onclick', 'click', 'mousedown', 'keyup', 'on', 'listen', 'trigger'],
      explanation: {
        en: "addEventListener('click', handler) attaches a click listener to the element.",
        ka: "addEventListener('click', handler) ამატებს click ლისენერს ელემენტზე.",
        ru: "addEventListener('click', handler) прикрепляет обработчик клика.",
      },
    },
    {
      id: 'fb-m4',
      category: 'closures',
      codeSnippet: "// Closure counter factory",
      instruction: {
        en: "Complete the closure to create a counter function.",
        ka: "შეავსეთ ჩახურვა მთვლელი ფუნქციის შესაქმნელად.",
        ru: "Завершите замыкание для создания функции-счётчика.",
      },
      template: "function makeCounter() { {{0}} count = 0; {{1}} function() { {{2}} ++count; }; }",
      answers: ['let', 'return', 'return'],
      wordBank: ['let', 'var', 'const', 'return', 'yield', 'export', 'count', 'function', '++', 'new'],
      explanation: {
        en: "'let count' creates a private variable. 'return function()' exposes the counter via closure.",
        ka: "'let count' ქმნის პირად ცვლადს. 'return function()' კი ჩახურვის გამოყენებით მის ხელმისაწვდომობას ზრდის.",
        ru: "'let count' создаёт приватную переменную, которую возвращает замыкание.",
      },
    },
    {
      id: 'fb-m5',
      category: 'objects',
      codeSnippet: "const obj = { a: 1, b: 2, c: 3 };",
      instruction: {
        en: "Complete the code to get all keys of the object.",
        ka: "შეავსეთ კოდი ობიექტის ყველა გასაღების მისაღებად.",
        ru: "Завершите код для получения всех ключей объекта.",
      },
      template: "const keys = {{0}} . {{1}} ( {{2}} );",
      answers: ['Object', 'keys', 'obj'],
      wordBank: ['Object', 'Array', 'keys', 'values', 'entries', 'obj', 'key', 'props', 'get', 'list'],
      explanation: {
        en: "Object.keys(obj) returns an array of the object's own enumerable property names.",
        ka: "Object.keys(obj) აბრუნებს ობიექტის საკუთარი ჩამოთვლადი თვისებების სახელების მასივს.",
        ru: "Object.keys(obj) возвращает массив имён перечисляемых свойств объекта.",
      },
    },
    {
      id: 'fb-m6',
      category: 'functions',
      codeSnippet: "// Function that returns a default value if name is missing",
      instruction: {
        en: "Use default parameters to set name to 'Guest'.",
        ka: "გამოიყენეთ ნაგულისხმევი პარამეტრები, რომ name იყოს 'Guest'.",
        ru: "Используйте параметры по умолчанию, чтобы name был 'Guest'.",
      },
      template: "function greet( {{0}} = '{{1}}' ) { return 'Hello ' + name; }",
      answers: ['name', 'Guest'],
      wordBank: ['name', 'Guest', 'user', 'Anonymous', 'let', 'const', 'default', 'arg'],
      explanation: {
        en: "Default parameters allow named parameters to be initialized with default values if no value is passed.",
        ka: "ნაგულისხმევი პარამეტრები საშუალებას გვაძლევს განვსაზღვროთ მნიშვნელობა თუ არგუმენტი არ გადმოიცემა.",
        ru: "Параметры по умолчанию инициализируются, если значение не передано.",
      },
    },
    {
      id: 'fb-m7',
      category: 'arrays',
      codeSnippet: "const items = ['a', 'b', 'c'];",
      instruction: {
        en: "Check if 'b' exists in the array using includes().",
        ka: "შეამოწმეთ არის თუ არა 'b' მასივში includes()-ით.",
        ru: "Проверьте наличие 'b' в массиве через includes().",
      },
      template: "const hasB = items . {{0}} ( '{{1}}' );",
      answers: ['includes', 'b'],
      wordBank: ['includes', 'find', 'indexOf', 'b', 'a', 'contains', 'has', 'exists'],
      explanation: {
        en: "The includes() method determines whether an array includes a certain value among its entries.",
        ka: "includes() მეთოდი ადგენს, შეიცავს თუ არა მასივი გარკვეულ მნიშვნელობას.",
        ru: "Метод includes() проверяет наличие значения в массиве.",
      },
    },
  ],
  advanced: [
    {
      id: 'fb-a1',
      category: 'promises',
      codeSnippet: "// Async function to fetch JSON data",
      instruction: {
        en: "Complete the async function to fetch and return JSON.",
        ka: "შეავსეთ async ფუნქცია JSON მონაცემების მისაღებად.",
        ru: "Завершите async функцию для получения JSON данных.",
      },
      template: "{{0}} function getData(url) { const res = {{1}} fetch(url); return {{2}} res.json(); }",
      answers: ['async', 'await', 'await'],
      wordBank: ['async', 'await', 'sync', 'then', 'return', 'promise', 'resolve', 'fetch', 'defer', 'yield'],
      explanation: {
        en: "'async' marks the function as asynchronous. 'await' pauses until the Promise resolves.",
        ka: "'async' ფუნქციას ასინქრონულად ნიშნავს. 'await' ჩერდება სანამ Promise შესრულდება.",
        ru: "'async' помечает функцию асинхронной. 'await' ждёт разрешения Promise.",
      },
    },
    {
      id: 'fb-a2',
      category: 'general',
      codeSnippet: "const user = { name: 'Alex', age: 30, city: 'Tbilisi' };",
      instruction: {
        en: "Complete the destructuring to extract name and age.",
        ka: "შეავსეთ დესტრუქტურიზაცია name და age-ის ამოსაღებად.",
        ru: "Завершите деструктуризацию для извлечения name и age.",
      },
      template: "const { {{0}} , {{1}} } = {{2}} ;",
      answers: ['name', 'age', 'user'],
      wordBank: ['name', 'age', 'city', 'user', 'obj', 'Alex', '30', 'const', 'let', '=>'],
      explanation: {
        en: "Destructuring syntax { name, age } = user extracts properties into variables.",
        ka: "დესტრუქტურიზაციის სინტაქსი { name, age } = user გამოჰყოფს თვისებებს ცვლადებში.",
        ru: "Деструктуризация { name, age } = user извлекает свойства в переменные.",
      },
    },
    {
      id: 'fb-a3',
      category: 'arrays',
      codeSnippet: "const a = [1, 2, 3];\nconst b = [4, 5, 6];",
      instruction: {
        en: "Complete the code to merge both arrays using spread.",
        ka: "შეავსეთ კოდი spread-ის გამოყენებით ორი მასივის შერწყმისთვის.",
        ru: "Завершите код для объединения массивов через spread.",
      },
      template: "const merged = [ {{0}} a , {{1}} b ];",
      answers: ['...', '...'],
      wordBank: ['...', '..', '.', 'spread', 'concat', 'push', '+', 'merge', 'a', 'b'],
      explanation: {
        en: "The spread operator (...) expands an array's elements into another array.",
        ka: "Spread ოპერატორი (...) გასაშლელ მასივს სხვა მასივში ბრტყელ ელემენტებად ამატებს.",
        ru: "Оператор spread (...) разворачивает элементы массива внутри другого массива.",
      },
    },
    {
      id: 'fb-a4',
      category: 'promises',
      codeSnippet: "const p1 = fetch('/api/users');\nconst p2 = fetch('/api/posts');",
      instruction: {
        en: "Complete the code to run both requests in parallel.",
        ka: "შეავსეთ კოდი ორი მოთხოვნის პარალელურად გასაშვებად.",
        ru: "Завершите код для параллельного выполнения запросов.",
      },
      template: "const [users, posts] = {{0}} Promise . {{1}} ( [ p1 , p2 ] );",
      answers: ['await', 'all'],
      wordBank: ['await', 'async', 'all', 'any', 'race', 'then', 'resolve', 'settle', 'wait', 'parallel'],
      explanation: {
        en: "Promise.all() waits for all promises to resolve in parallel, then returns their values.",
        ka: "Promise.all() ელოდება ყველა Promise-ის პარალელურ შესრულებას.",
        ru: "Promise.all() ждёт параллельного выполнения всех промисов.",
      },
    },
    {
      id: 'fb-a5',
      category: 'functions',
      codeSnippet: "// Curried add function",
      instruction: {
        en: "Complete the curried function that adds two numbers.",
        ka: "შეავსეთ curried ფუნქცია ორი რიცხვის შესაკრებად.",
        ru: "Завершите каррированную функцию для сложения чисел.",
      },
      template: "const add = ({{0}}) {{1}} ({{2}}) => a + b;",
      answers: ['a', '=>', 'b'],
      wordBank: ['=>', 'a', 'b', 'c', 'return', '+', 'function', '=', 'const', 'let'],
      explanation: {
        en: "Currying: add(a) returns a function that takes (b) and returns a + b.",
        ka: "Currying: add(a) აბრუნებს ფუნქციას, რომელიც (b)-ს იღებს და a + b-ს აბრუნებს.",
        ru: "Каррирование: add(a) возвращает функцию, принимающую (b) и возвращающую a + b.",
      },
    },
    {
      id: 'fb-a6',
      category: 'general',
      codeSnippet: "// Create a unique set of values",
      instruction: {
        en: "Complete the code to create a Set from an array.",
        ka: "შეავსეთ კოდი მასივიდან Set-ის შესაქმნელად.",
        ru: "Завершите код для создания Set из массива.",
      },
      template: "const unique = {{0}} {{1}} ( [1, 2, 2, 3] );",
      answers: ['new', 'Set'],
      wordBank: ['new', 'Set', 'Map', 'Array', 'unique', 'create', 'Object', 'from'],
      explanation: {
        en: "A Set is a collection of unique values. duplicates are automatically removed.",
        ka: "Set არის უნიკალური მნიშვნელობების კოლექცია. დუბლიკატები ავტომატურად იშლება.",
        ru: "Set — это коллекция уникальных значений, дубликаты удаляются автоматически.",
      },
    },
    {
      id: 'fb-a7',
      category: 'promises',
      codeSnippet: "// Resolve a promise after 1 second",
      instruction: {
        en: "Complete the Promise that resolves after a timeout.",
        ka: "შეავსეთ Promise, რომელიც ტაიმაუტის შემდეგ სრულდება.",
        ru: "Завершите Promise, разрешающийся после таймаута.",
      },
      template: "new Promise( {{0}} => {{1}} ( {{2}} , 1000 ) );",
      answers: ['res', 'setTimeout', 'res'],
      wordBank: ['res', 'rej', 'resolve', 'reject', 'setTimeout', 'wait', 'promise', 'callback', 'then'],
      explanation: {
        en: "Promises take a callback with (resolve, reject). setTimeout triggers the resolution.",
        ka: "Promise-ებს გადაეცემათ (resolve, reject). setTimeout იწვევს მის შესრულებას.",
        ru: "Промисы принимают (resolve, reject). setTimeout вызывает разрешение.",
      },
    },
  ],
};

const resolveNodeSlug = (nodeSlug) => normalizeQuizNodeSlug(nodeSlug || getActiveQuizNodeSlug());

const matchesDifficulty = (q, difficulty) => difficulty === 'all' || q.difficulty === difficulty;

export async function getCustomFillBlankQuestions(nodeSlug = getActiveQuizNodeSlug()) {
  const resolvedNode = resolveNodeSlug(nodeSlug);
  const local = readLocalCustomFillBlankQuestions().filter((item) => normalizeQuizNodeSlug(item.nodeSlug || item.node_slug || resolvedNode) === resolvedNode);
  try {
    const res = await fetch(`/api/fill-blank-questions?nodeSlug=${encodeURIComponent(resolvedNode)}&source=custom`);
    if (res.ok) {
      const remote = await res.json();
      return mergeById([...local, ...remote]).filter((item) => normalizeQuizNodeSlug(item.nodeSlug || item.node_slug || resolvedNode) === resolvedNode);
    }
  } catch (e) {
    console.error(e);
  }
  return local;
}

export async function getBuiltInFillBlankQuestions(nodeSlug = getActiveQuizNodeSlug()) {
  try {
    const res = await fetch(`/api/fill-blank-questions?nodeSlug=${encodeURIComponent(resolveNodeSlug(nodeSlug))}&source=builtin`);
    if (!res.ok) return [];
    const questions = await res.json();
    return questions.map((q) => ({ ...q, type: 'fill-blank', isBuiltIn: true }));
  } catch (e) {
    console.error(e);
    return [];
  }
}

export async function saveCustomFillBlankQuestion(question, nodeSlug = getActiveQuizNodeSlug()) {
  const resolvedNode = resolveNodeSlug(nodeSlug);
  validateFillBlankQuestion(question);
  const payload = { ...question, nodeSlug: resolvedNode, source: 'custom' };
  const local = readLocalCustomFillBlankQuestions().filter((item) => String(item.id) !== String(payload.id));
  writeLocalCustomFillBlankQuestions([...local, payload]);

  try {
    const res = await fetch('/api/fill-blank-questions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      const saved = await res.json().catch(() => payload);
      const synced = mergeById([
        ...readLocalCustomFillBlankQuestions().filter((item) => String(item.id) !== String(saved.id)),
        { ...payload, ...saved, nodeSlug: resolvedNode },
      ]);
      writeLocalCustomFillBlankQuestions(synced);
    }
  } catch (e) {
    console.error('Failed to save fill-blank question', e);
  }
}

export async function deleteCustomFillBlankQuestion(id) {
  const next = readLocalCustomFillBlankQuestions().filter((item) => String(item.id) !== String(id));
  writeLocalCustomFillBlankQuestions(next);
  try {
    await fetch(`/api/fill-blank-questions/${id}`, { method: 'DELETE' });
  } catch (e) {
    console.error('Failed to delete fill-blank question', e);
  }
}

export async function getFillBlankQuestions(difficulty, count, nodeSlug = getActiveQuizNodeSlug()) {
  const [customQs, builtInQs] = await Promise.all([
    getCustomFillBlankQuestions(nodeSlug),
    getBuiltInFillBlankQuestions(nodeSlug),
  ]);

  const allQs = [
    ...customQs.filter((q) => matchesDifficulty(q, difficulty)).map((q) => ({ ...q, type: 'fill-blank' })),
    ...builtInQs.filter((q) => matchesDifficulty(q, difficulty)),
  ];

  const shuffled = [...allQs].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}
