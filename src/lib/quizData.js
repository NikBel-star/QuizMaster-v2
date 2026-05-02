import { getFillBlankQuestions } from './fillBlankData';

const defaultQuestions = {
  beginner: [
    {
      category: "variables",
      question: {
        en: "What is the correct way to declare a variable?",
        ka: "რომელია ცვლადის გამოცხადების სწორი გზა?",
        ru: "Какой правильный способ объявить переменную?"
      },
      options: {
        en: ["var x", "variable x", "v x", "declare x"],
        ka: ["var x", "variable x", "v x", "declare x"],
        ru: ["var x", "variable x", "v x", "declare x"]
      },
      correctIndex: 0,
      explanation: {
        en: "'var' is used to declare variables in JavaScript.",
        ka: "'var' გამოიყენება ცვლადების გამოსაცხადებლად JavaScript-ში.",
        ru: "'var' используется для объявления переменных в JavaScript."
      }
    },
    {
      category: "variables",
      question: {
        en: "Which keyword creates a block-scoped variable in JavaScript?",
        ka: "რომელი საკვანძო სიტყვა ქმნის ბლოკ-სკოუპიან ცვლადს JavaScript-ში?",
        ru: "Какое ключевое слово создает переменную с блочной областью видимости?"
      },
      options: {
        en: ["let", "var", "create", "variable"],
        ka: ["let", "var", "create", "variable"],
        ru: ["let", "var", "create", "variable"]
      },
      correctIndex: 0,
      explanation: {
        en: "'let' creates block-scoped variables, unlike 'var' which is function-scoped.",
        ka: "'let' ქმნის ბლოკ-სკოუპიან ცვლადებს, განსხვავებით 'var'-ისგან.",
        ru: "'let' создает переменные с блочной областью видимости, в отличие от 'var'."
      }
    },
    {
      category: "general",
      question: {
        en: "What is an event in JavaScript?",
        ka: "რა არის ივენტი JavaScript-ში?",
        ru: "Что такое событие в JavaScript?"
      },
      options: {
        en: ["An action that occurs in the browser", "A type of variable", "A CSS property", "A data type"],
        ka: ["მოქმედება ბრაუზერში", "ცვლადის ტიპი", "CSS თვისება", "მონაცემთა ტიპი"],
        ru: ["Действие в браузере", "Тип переменной", "Свойство CSS", "Тип данных"]
      },
      correctIndex: 0,
      explanation: {
        en: "Events are actions like clicks, key presses, or page loads that JavaScript can respond to.",
        ka: "ივენთები არის მოქმედებები, როგორიცაა კლიკი, ღილაკის დაჭერა ან გვერდის ჩატვირთვა.",
        ru: "События — это действия, такие как клики, нажатия клавиш или загрузка страницы."
      }
    },
    {
      category: "variables",
      question: {
        en: "What value does an uninitialized variable have?",
        ka: "რა მნიშვნელობა აქვს ცვლადს, რომელიც არ მინიჭებია?",
        ru: "Какое значение имеет неинициализированная переменная?"
      },
      options: {
        en: ["undefined", "null", "0", "NaN"],
        ka: ["undefined", "null", "0", "NaN"],
        ru: ["undefined", "null", "0", "NaN"]
      },
      correctIndex: 0,
      explanation: {
        en: "Variables declared but not assigned a value are 'undefined' by default.",
        ka: "გამოცხადებული, მაგრამ მნიშვნელობა არმინიჭებული ცვლადები 'undefined'-ია.",
        ru: "Переменные, объявленные без присвоения значения, по умолчанию имеют значение 'undefined'."
      }
    },
    {
      category: "general",
      question: {
        en: "What does 'typeof' operator return for a string?",
        ka: "რას აბრუნებს 'typeof' ოპერატორი სტრინგისთვის?",
        ru: "Что возвращает оператор 'typeof' для строки?"
      },
      options: {
        en: ['"string"', '"text"', '"str"', '"String"'],
        ka: ['"string"', '"text"', '"str"', '"String"'],
        ru: ['"string"', '"text"', '"str"', '"String"']
      },
      correctIndex: 0,
      explanation: {
        en: "The typeof operator returns 'string' (lowercase) for string values.",
        ka: "typeof ოპერატორი აბრუნებს 'string'-ს (პატარა ასოებით) სტრინგის მნიშვნელობებისთვის.",
        ru: "Оператор typeof возвращает 'string' (в нижнем регистре) для строковых значений."
      }
    },
    {
      category: "arrays",
      question: {
        en: "How do you create an array in JavaScript?",
        ka: "როგორ ქმნი მასივს JavaScript-ში?",
        ru: "Как создать массив в JavaScript?"
      },
      options: {
        en: ["var arr = []", "var arr = ()", "var arr = {}", "var arr = <>"],
        ka: ["var arr = []", "var arr = ()", "var arr = {}", "var arr = <>"],
        ru: ["var arr = []", "var arr = ()", "var arr = {}", "var arr = <>"]
      },
      correctIndex: 0,
      explanation: {
        en: "Arrays are created using square brackets [].",
        ka: "მასივები იქმნება კვადრატული ფრჩხილებით [].",
        ru: "Массивы создаются с помощью квадратных скобок []."
      }
    },
    {
      category: "functions",
      question: {
        en: "Which keyword is used to define a function?",
        ka: "რომელი საკვანძო სიტყვა გამოიყენება ფუნქციის განსასაზღვრად?",
        ru: "Какое ключевое слово используется для определения функции?"
      },
      options: {
        en: ["function", "func", "def", "fn"],
        ka: ["function", "func", "def", "fn"],
        ru: ["function", "func", "def", "fn"]
      },
      correctIndex: 0,
      explanation: {
        en: "The 'function' keyword is used to define functions in JavaScript.",
        ka: "'function' საკვანძო სიტყვა გამოიყენება JavaScript-ში ფუნქციების განსაზღვრისთვის.",
        ru: "Ключевое слово 'function' используется для определения функций в JavaScript."
      }
    },
    {
      category: "general",
      question: {
        en: "What does console.log() do?",
        ka: "რას აკეთებს console.log()?",
        ru: "Что делает console.log()?"
      },
      options: {
        en: ["Prints output to console", "Creates a variable", "Displays an alert", "Saves to file"],
        ka: ["კონსოლში გამოაქვს შედეგი", "ცვლადს ქმნის", "alert-ს აჩვენებს", "ფაილში ინახავს"],
        ru: ["Выводит данные в консоль", "Создает переменную", "Показывает alert", "Сохраняет в файл"]
      },
      correctIndex: 0,
      explanation: {
        en: "console.log() outputs messages to the browser's developer console.",
        ka: "console.log() გამოაქვს შეტყობინებები ბრაუზერის დეველოპერ კონსოლში.",
        ru: "console.log() выводит сообщения в консоль разработчика браузера."
      }
    },
    {
      category: "loops",
      question: {
        en: "Which loop is guaranteed to run at least once?",
        ka: "რომელი ციკლი გარანტირებულად სრულდება მინიმუმ ერთხელ?",
        ru: "Какой цикл гарантированно выполнится хотя бы один раз?"
      },
      options: {
        en: ["do...while", "for", "while", "for...in"],
        ka: ["do...while", "for", "while", "for...in"],
        ru: ["do...while", "for", "while", "for...in"]
      },
      correctIndex: 0,
      explanation: {
        en: "do...while loop runs the code block first, then checks the condition.",
        ka: "do...while ციკლი ჯერ კოდის ბლოკს ასრულებს, შემდეგ ამოწმებს პირობას.",
        ru: "Цикл do...while сначала выполняет блок кода, затем проверяет условие."
      }
    },
    {
      category: "objects",
      question: {
        en: "How do you access a property of an object?",
        ka: "როგორ მივწვდეთ ობიექტის თვისებას?",
        ru: "Как получить доступ к свойству объекта?"
      },
      options: {
        en: ["obj.property", "obj->property", "obj::property", "obj#property"],
        ka: ["obj.property", "obj->property", "obj::property", "obj#property"],
        ru: ["obj.property", "obj->property", "obj::property", "obj#property"]
      },
      correctIndex: 0,
      explanation: {
        en: "Dot notation (obj.property) or bracket notation (obj['property']) can be used.",
        ka: "წერტილის ნოტაცია (obj.property) ან ფრჩხილის ნოტაცია (obj['property']) გამოიყენება.",
        ru: "Используется точечная нотация (obj.property) или скобочная (obj['property'])."
      }
    },
  ],
  intermediate: [
    {
      category: "closures",
      question: {
        en: "What is a closure in JavaScript?",
        ka: "რა არის ჩახურვა (closure) JavaScript-ში?",
        ru: "Что такое замыкание (closure) в JavaScript?"
      },
      options: {
        en: [
          "A function that has access to its outer scope variables",
          "A way to close the browser window",
          "A method to end a loop",
          "A type of error handling"
        ],
        ka: [
          "ფუნქცია, რომელიც წვდება გარე სკოუპის ცვლადებს",
          "ბრაუზერის ფანჯრის დახურვის გზა",
          "ციკლის დასრულების მეთოდი",
          "შეცდომების დამუშავების ტიპი"
        ],
        ru: [
          "Функция с доступом к переменным внешней области видимости",
          "Способ закрыть окно браузера",
          "Метод завершения цикла",
          "Тип обработки ошибок"
        ]
      },
      correctIndex: 0,
      explanation: {
        en: "A closure is a function that remembers variables from its outer scope even after the outer function has returned.",
        ka: "ჩახურვა არის ფუნქცია, რომელიც ახსოვს ცვლადები გარე სკოუპიდან, მაშინაც კი, როცა გარე ფუნქცია დაბრუნებულია.",
        ru: "Замыкание — это функция, которая помнит переменные из внешней области видимости."
      }
    },
    {
      category: "promises",
      question: {
        en: "What is a Promise in JavaScript?",
        ka: "რა არის Promise JavaScript-ში?",
        ru: "Что такое Promise в JavaScript?"
      },
      options: {
        en: [
          "An object representing an asynchronous operation",
          "A guaranteed return value",
          "A type of loop",
          "A synchronous function"
        ],
        ka: [
          "ობიექტი, რომელიც წარმოადგენს ასინქრონულ ოპერაციას",
          "გარანტირებული დაბრუნებული მნიშვნელობა",
          "ციკლის ტიპი",
          "სინქრონული ფუნქცია"
        ],
        ru: [
          "Объект, представляющий асинхронную операцию",
          "Гарантированное возвращаемое значение",
          "Тип цикла",
          "Синхронная функция"
        ]
      },
      correctIndex: 0,
      explanation: {
        en: "A Promise represents an asynchronous operation that may complete in the future and return a value.",
        ka: "Promise არის ობიექტი, რომელიც წარმოადგენს ასინქრონულ ოპერაციას, რომელიც მომავალში დასრულდება.",
        ru: "Promise представляет асинхронную операцию, которая может завершиться в будущем."
      }
    },
    {
      category: "arrays",
      question: {
        en: "What does Array.map() return?",
        ka: "რას აბრუნებს Array.map()?",
        ru: "Что возвращает Array.map()?"
      },
      options: {
        en: ["A new array", "The same array", "A boolean", "undefined"],
        ka: ["ახალ მასივს", "იგივე მასივს", "ბულეანს", "undefined"],
        ru: ["Новый массив", "Тот же массив", "Булево значение", "undefined"]
      },
      correctIndex: 0,
      explanation: {
        en: "map() creates a new array with results of calling a function for every element.",
        ka: "map() ქმნის ახალ მასივს თითოეულ ელემენტზე ფუნქციის გამოძახების შედეგებით.",
        ru: "map() создает новый массив с результатами вызова функции для каждого элемента."
      }
    },
    {
      category: "functions",
      question: {
        en: "What is an arrow function?",
        ka: "რა არის arrow ფუნქცია?",
        ru: "Что такое стрелочная функция?"
      },
      options: {
        en: ["A shorter syntax for writing functions", "A function that points to another function", "A deprecated feature", "A type of loop"],
        ka: ["ფუნქციების ჩაწერის მოკლე სინტაქსი", "ფუნქცია, რომელიც სხვა ფუნქციაზე მიუთითებს", "მოძველებული ფუნქცია", "ციკლის ტიპი"],
        ru: ["Краткий синтаксис для написания функций", "Функция, указывающая на другую", "Устаревшая возможность", "Тип цикла"]
      },
      correctIndex: 0,
      explanation: {
        en: "Arrow functions (=>) provide a concise syntax and don't have their own 'this'.",
        ka: "Arrow ფუნქციები (=>) უზრუნველყოფენ მოკლე სინტაქსს და არ აქვთ საკუთარი 'this'.",
        ru: "Стрелочные функции (=>) предоставляют краткий синтаксис и не имеют собственного 'this'."
      }
    },
    {
      category: "dom",
      question: {
        en: "What does document.querySelector() do?",
        ka: "რას აკეთებს document.querySelector()?",
        ru: "Что делает document.querySelector()?"
      },
      options: {
        en: ["Returns the first matching element", "Returns all matching elements", "Creates a new element", "Deletes an element"],
        ka: ["აბრუნებს პირველ შესაბამის ელემენტს", "აბრუნებს ყველა შესაბამის ელემენტს", "ქმნის ახალ ელემენტს", "შლის ელემენტს"],
        ru: ["Возвращает первый подходящий элемент", "Возвращает все подходящие элементы", "Создает новый элемент", "Удаляет элемент"]
      },
      correctIndex: 0,
      explanation: {
        en: "querySelector() returns the first element matching the CSS selector.",
        ka: "querySelector() აბრუნებს პირველ ელემენტს, რომელიც ემთხვევა CSS სელექტორს.",
        ru: "querySelector() возвращает первый элемент, соответствующий CSS-селектору."
      }
    },
    {
      category: "general",
      question: {
        en: "What is the difference between == and ===?",
        ka: "რა განსხვავებაა == და === შორის?",
        ru: "В чем разница между == и ===?"
      },
      options: {
        en: ["=== checks type and value, == only value", "No difference", "== is faster", "=== is deprecated"],
        ka: ["=== ამოწმებს ტიპსაც და მნიშვნელობასაც, == მხოლოდ მნიშვნელობას", "განსხვავება არ არის", "== უფრო სწრაფია", "=== მოძველებულია"],
        ru: ["=== проверяет тип и значение, == только значение", "Нет разницы", "== быстрее", "=== устарел"]
      },
      correctIndex: 0,
      explanation: {
        en: "=== (strict equality) checks both type and value, while == performs type coercion.",
        ka: "=== (მკაცრი შედარება) ამოწმებს ტიპსაც და მნიშვნელობასაც, == კი ასრულებს ტიპის კონვერსიას.",
        ru: "=== (строгое равенство) проверяет тип и значение, а == выполняет приведение типов."
      }
    },
    {
      category: "events",
      question: {
        en: "What is event bubbling?",
        ka: "რა არის event bubbling?",
        ru: "Что такое всплытие событий (event bubbling)?"
      },
      options: {
        en: ["Events propagate from child to parent elements", "Events only fire on the target", "Events propagate from parent to child", "Events are cancelled"],
        ka: ["მოვლენები შვილიდან მშობელ ელემენტებზე ვრცელდება", "მოვლენები მხოლოდ სამიზნეზე მუშაობს", "მოვლენები მშობლიდან შვილზე ვრცელდება", "მოვლენები უქმდება"],
        ru: ["События распространяются от дочернего к родительскому", "События срабатывают только на целевом элементе", "События от родителя к дочернему", "События отменяются"]
      },
      correctIndex: 0,
      explanation: {
        en: "In event bubbling, an event fires on the target element first and then propagates up to parent elements.",
        ka: "Event bubbling-ის დროს მოვლენა ჯერ სამიზნე ელემენტზე ეშვება, შემდეგ მშობელ ელემენტებზე.",
        ru: "При всплытии событие сначала срабатывает на целевом элементе, затем поднимается к родительским."
      }
    },
    {
      category: "objects",
      question: {
        en: "What does Object.keys() return?",
        ka: "რას აბრუნებს Object.keys()?",
        ru: "Что возвращает Object.keys()?"
      },
      options: {
        en: ["An array of property names", "An array of property values", "The number of properties", "A new object"],
        ka: ["თვისებების სახელების მასივს", "თვისებების მნიშვნელობების მასივს", "თვისებების რაოდენობას", "ახალ ობიექტს"],
        ru: ["Массив имен свойств", "Массив значений свойств", "Количество свойств", "Новый объект"]
      },
      correctIndex: 0,
      explanation: {
        en: "Object.keys() returns an array of a given object's own property names.",
        ka: "Object.keys() აბრუნებს მოცემული ობიექტის საკუთარი თვისებების სახელების მასივს.",
        ru: "Object.keys() возвращает массив собственных имен свойств объекта."
      }
    },
    {
      category: "functions",
      question: {
        en: "What is a callback function?",
        ka: "რა არის callback ფუნქცია?",
        ru: "Что такое callback функция?"
      },
      options: {
        en: ["A function passed as argument to another function", "A function that calls itself", "A built-in function", "An error handler"],
        ka: ["ფუნქცია, გადაცემული არგუმენტად სხვა ფუნქციაში", "ფუნქცია, რომელიც თავის თავს იძახებს", "ჩაშენებული ფუნქცია", "შეცდომის დამმუშავებელი"],
        ru: ["Функция, переданная как аргумент другой функции", "Функция, вызывающая саму себя", "Встроенная функция", "Обработчик ошибок"]
      },
      correctIndex: 0,
      explanation: {
        en: "A callback is a function passed into another function as an argument to be executed later.",
        ka: "Callback არის ფუნქცია, რომელიც სხვა ფუნქციაში არგუმენტად გადაეცემა შემდეგ შესასრულებლად.",
        ru: "Callback — это функция, переданная в другую функцию в качестве аргумента."
      }
    },
    {
      category: "general",
      question: {
        en: "What does JSON.parse() do?",
        ka: "რას აკეთებს JSON.parse()?",
        ru: "Что делает JSON.parse()?"
      },
      options: {
        en: ["Converts JSON string to JavaScript object", "Converts object to JSON string", "Validates JSON", "Creates a new JSON file"],
        ka: ["JSON სტრინგს JavaScript ობიექტად გარდაქმნის", "ობიექტს JSON სტრინგად გარდაქმნის", "JSON-ს ვალიდაციას ახდენს", "ახალ JSON ფაილს ქმნის"],
        ru: ["Преобразует JSON строку в объект JavaScript", "Преобразует объект в JSON строку", "Проверяет JSON", "Создает новый JSON файл"]
      },
      correctIndex: 0,
      explanation: {
        en: "JSON.parse() parses a JSON string and constructs a JavaScript value or object.",
        ka: "JSON.parse() აანალიზებს JSON სტრინგს და აკონსტრუირებს JavaScript მნიშვნელობას ან ობიექტს.",
        ru: "JSON.parse() разбирает строку JSON и создает JavaScript значение или объект."
      }
    },
  ],
  advanced: [
    {
      category: "promises",
      question: {
        en: "What does async/await syntax simplify?",
        ka: "რას ამარტივებს async/await სინტაქსი?",
        ru: "Что упрощает синтаксис async/await?"
      },
      options: {
        en: ["Working with Promises", "Variable declarations", "DOM manipulation", "CSS styling"],
        ka: ["Promise-ებთან მუშაობას", "ცვლადების გამოცხადებას", "DOM მანიპულაციას", "CSS სტილიზაციას"],
        ru: ["Работу с промисами", "Объявление переменных", "Работу с DOM", "CSS стилизацию"]
      },
      correctIndex: 0,
      explanation: {
        en: "async/await is syntactic sugar over Promises, making asynchronous code look synchronous.",
        ka: "async/await არის სინტაქსური გამარტივება Promise-ების ზემოდან, ასინქრონულ კოდს სინქრონულის მსგავსს ხდის.",
        ru: "async/await — синтаксический сахар над промисами, делающий асинхронный код похожим на синхронный."
      }
    },
    {
      category: "closures",
      question: {
        en: "What is the output of: (function(){ var a = b = 3; })(); console.log(b);",
        ka: "რა იქნება შედეგი: (function(){ var a = b = 3; })(); console.log(b);",
        ru: "Каков будет вывод: (function(){ var a = b = 3; })(); console.log(b);"
      },
      options: {
        en: ["3", "undefined", "ReferenceError", "null"],
        ka: ["3", "undefined", "ReferenceError", "null"],
        ru: ["3", "undefined", "ReferenceError", "null"]
      },
      correctIndex: 0,
      explanation: {
        en: "b = 3 creates a global variable, while 'var a' is local to the IIFE.",
        ka: "b = 3 ქმნის გლობალურ ცვლადს, ხოლო 'var a' ლოკალურია IIFE-ში.",
        ru: "b = 3 создает глобальную переменную, а 'var a' локальна в IIFE."
      }
    },
    {
      category: "promises",
      question: {
        en: "What does Promise.all() do?",
        ka: "რას აკეთებს Promise.all()?",
        ru: "Что делает Promise.all()?"
      },
      options: {
        en: ["Waits for all promises to resolve", "Runs promises sequentially", "Returns the first resolved promise", "Cancels all promises"],
        ka: ["ელოდება ყველა Promise-ის დასრულებას", "Promise-ებს თანმიმდევრობით ასრულებს", "პირველ დასრულებულ Promise-ს აბრუნებს", "ყველა Promise-ს აუქმებს"],
        ru: ["Ждет выполнения всех промисов", "Запускает промисы последовательно", "Возвращает первый выполненный промис", "Отменяет все промисы"]
      },
      correctIndex: 0,
      explanation: {
        en: "Promise.all() takes an array of promises and resolves when all of them are fulfilled.",
        ka: "Promise.all() იღებს Promise-ების მასივს და სრულდება, როცა ყველა შესრულებულია.",
        ru: "Promise.all() принимает массив промисов и разрешается, когда все выполнены."
      }
    },
    {
      category: "general",
      question: {
        en: "What is the event loop in JavaScript?",
        ka: "რა არის event loop JavaScript-ში?",
        ru: "Что такое event loop в JavaScript?"
      },
      options: {
        en: ["A mechanism that handles asynchronous callbacks", "A type of for loop", "A way to repeat events", "A DOM event handler"],
        ka: ["მექანიზმი, რომელიც ასინქრონულ callback-ებს ამუშავებს", "for ციკლის ტიპი", "მოვლენების გამეორების გზა", "DOM მოვლენის დამმუშავებელი"],
        ru: ["Механизм обработки асинхронных колбэков", "Тип цикла for", "Способ повторения событий", "Обработчик DOM событий"]
      },
      correctIndex: 0,
      explanation: {
        en: "The event loop continuously checks the call stack and task queue, executing callbacks when the stack is empty.",
        ka: "Event loop განუწყვეტლივ ამოწმებს call stack-ს და task queue-ს, ასრულებს callback-ებს, როცა სტეკი ცარიელია.",
        ru: "Event loop непрерывно проверяет стек вызовов и очередь задач, выполняя колбэки при пустом стеке."
      }
    },
    {
      category: "closures",
      question: {
        en: "What is a pure function?",
        ka: "რა არის სუფთა (pure) ფუნქცია?",
        ru: "Что такое чистая (pure) функция?"
      },
      options: {
        en: ["A function with no side effects that always returns same output for same input", "A function without parameters", "A function that never returns", "A built-in JavaScript function"],
        ka: ["ფუნქცია გვერდითი ეფექტების გარეშე, რომელიც ყოველთვის იგივე შედეგს აბრუნებს", "ფუნქცია პარამეტრების გარეშე", "ფუნქცია, რომელიც არასოდეს აბრუნებს მნიშვნელობას", "JavaScript-ის ჩაშენებული ფუნქცია"],
        ru: ["Функция без побочных эффектов, всегда возвращающая одинаковый результат", "Функция без параметров", "Функция, ничего не возвращающая", "Встроенная функция JavaScript"]
      },
      correctIndex: 0,
      explanation: {
        en: "A pure function always produces the same output for the same input and has no side effects.",
        ka: "სუფთა ფუნქცია ყოველთვის იგივე შედეგს აბრუნებს იგივე შესატანისთვის და არ აქვს გვერდითი ეფექტები.",
        ru: "Чистая функция всегда возвращает одинаковый результат для одинакового ввода и не имеет побочных эффектов."
      }
    },
    {
      category: "general",
      question: {
        en: "What is hoisting in JavaScript?",
        ka: "რა არის hoisting JavaScript-ში?",
        ru: "Что такое hoisting в JavaScript?"
      },
      options: {
        en: ["Moving declarations to the top of their scope", "A method to raise errors", "A way to lift DOM elements", "A debugging technique"],
        ka: ["გამოცხადებების სკოუპის თავში გადატანა", "შეცდომების აღმოჩენის მეთოდი", "DOM ელემენტების აწევის გზა", "დებაგინგის ტექნიკა"],
        ru: ["Перемещение объявлений наверх области видимости", "Метод вызова ошибок", "Способ поднятия DOM элементов", "Техника отладки"]
      },
      correctIndex: 0,
      explanation: {
        en: "JavaScript hoists declarations (not initializations) to the top of their containing scope.",
        ka: "JavaScript გამოცხადებებს (არა ინიციალიზაციებს) სკოუპის თავში გადააქვს.",
        ru: "JavaScript поднимает объявления (но не инициализации) наверх их области видимости."
      }
    },
    {
      category: "objects",
      question: {
        en: "What is prototypal inheritance?",
        ka: "რა არის პროტოტიპული მემკვიდრეობა?",
        ru: "Что такое прототипное наследование?"
      },
      options: {
        en: ["Objects can inherit properties from other objects via prototype chain", "Classes inherit from interfaces", "Functions inherit from objects", "Variables inherit from constants"],
        ka: ["ობიექტები სხვა ობიექტებისგან პროტოტიპის ჯაჭვით იღებენ თვისებებს", "კლასები ინტერფეისებისგან იღებენ მემკვიდრეობას", "ფუნქციები ობიექტებისგან", "ცვლადები კონსტანტებისგან"],
        ru: ["Объекты наследуют свойства через цепочку прототипов", "Классы наследуют от интерфейсов", "Функции наследуют от объектов", "Переменные наследуют от констант"]
      },
      correctIndex: 0,
      explanation: {
        en: "JavaScript uses prototype-based inheritance where objects can inherit from other objects directly.",
        ka: "JavaScript იყენებს პროტოტიპზე დაფუძნებულ მემკვიდრეობას, სადაც ობიექტები პირდაპირ სხვა ობიექტებისგან მემკვიდრეობენ.",
        ru: "JavaScript использует прототипное наследование, где объекты наследуют непосредственно от других объектов."
      }
    },
    {
      category: "general",
      question: {
        en: "What is the Temporal Dead Zone (TDZ)?",
        ka: "რა არის Temporal Dead Zone (TDZ)?",
        ru: "Что такое Temporal Dead Zone (TDZ)?"
      },
      options: {
        en: ["The period between variable hoisting and initialization for let/const", "A debugging technique", "A memory management concept", "A deprecated feature"],
        ka: ["პერიოდი let/const ცვლადის hoisting-სა და ინიციალიზაციას შორის", "დებაგინგის ტექნიკა", "მეხსიერების მართვის კონცეფცია", "მოძველებული ფუნქცია"],
        ru: ["Период между поднятием и инициализацией для let/const", "Техника отладки", "Концепция управления памятью", "Устаревшая возможность"]
      },
      correctIndex: 0,
      explanation: {
        en: "TDZ is the time between entering a scope where a variable is declared with let/const and its actual declaration/initialization.",
        ka: "TDZ არის დრო let/const ცვლადის სკოუპში შესვლასა და მის რეალურ გამოცხადებას/ინიციალიზაციას შორის.",
        ru: "TDZ — это время между входом в область видимости, где переменная объявлена с let/const, и её фактической инициализацией."
      }
    },
    {
      category: "functions",
      question: {
        en: "What is function currying?",
        ka: "რა არის ფუნქციის currying?",
        ru: "Что такое каррирование функции?"
      },
      options: {
        en: ["Transforming a function with multiple arguments into nested single-argument functions", "A way to name functions", "A method to delete functions", "A debugging pattern"],
        ka: ["ფუნქციის გარდაქმნა მრავალი არგუმენტიდან ჩადგმულ ერთარგუმენტიან ფუნქციებად", "ფუნქციების დასახელების გზა", "ფუნქციების წაშლის მეთოდი", "დებაგინგის პატერნი"],
        ru: ["Преобразование функции с несколькими аргументами в вложенные одноаргументные", "Способ именования функций", "Метод удаления функций", "Паттерн отладки"]
      },
      correctIndex: 0,
      explanation: {
        en: "Currying transforms f(a, b, c) into f(a)(b)(c), allowing partial application of arguments.",
        ka: "Currying გარდაქმნის f(a, b, c)-ს f(a)(b)(c)-ად, რაც არგუმენტების ნაწილობრივ გამოყენებას საშუალებას იძლევა.",
        ru: "Каррирование преобразует f(a, b, c) в f(a)(b)(c), позволяя частичное применение аргументов."
      }
    },
    {
      category: "general",
      question: {
        en: "What is a WeakMap in JavaScript?",
        ka: "რა არის WeakMap JavaScript-ში?",
        ru: "Что такое WeakMap в JavaScript?"
      },
      options: {
        en: ["A Map where keys are weakly referenced and can be garbage collected", "A Map with limited size", "A read-only Map", "A Map that only stores strings"],
        ka: ["Map, სადაც გასაღებები სუსტი მითითებით არის და შეიძლება გაიწმინდოს", "შეზღუდული ზომის Map", "მხოლოდ წაკითხვადი Map", "Map, რომელიც მხოლოდ სტრინგებს ინახავს"],
        ru: ["Map со слабыми ссылками на ключи, доступными для сборки мусора", "Map с ограниченным размером", "Map только для чтения", "Map только для строк"]
      },
      correctIndex: 0,
      explanation: {
        en: "WeakMap keys must be objects and are weakly referenced, allowing garbage collection when no other references exist.",
        ka: "WeakMap-ის გასაღებები ობიექტები უნდა იყოს და სუსტად არის მითითებული, რაც garbage collection-ს საშუალებას აძლევს.",
        ru: "Ключи WeakMap должны быть объектами и слабо связаны, что позволяет сборку мусора."
      }
    },
  ]
};

export async function getQuestions(difficulty, count, category = 'all') {
  const customQs = await getCustomQuestions();
  const fillBlankQs = await getFillBlankQuestions(difficulty, 20); // Get plenty to shuffle
  
  let defaultQs = (defaultQuestions[difficulty] || []).map(q => ({ ...q, type: 'mcq' }));
  let customMcq = customQs.filter(q => q.difficulty === difficulty).map(q => ({ ...q, type: 'mcq' }));
  let fillBlankProcessed = fillBlankQs.map(q => ({ ...q, type: 'fill-blank' }));

  if (category !== 'all') {
    defaultQs = defaultQs.filter(q => q.category === category);
    customMcq = customMcq.filter(q => q.category === category);
    fillBlankProcessed = fillBlankProcessed.filter(q => q.category === category);
  }
  
  const allQuestions = [...defaultQs, ...customMcq, ...fillBlankProcessed].filter(Boolean);
  
  const shuffled = [...allQuestions].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

export async function getCustomQuestions() {
  try {
    const res = await fetch('/api/questions');
    if (!res.ok) return [];
    return await res.json();
  } catch (e) {
    console.error(e);
    return [];
  }
}

export async function saveCustomQuestion(question) {
  try {
    await fetch('/api/questions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(question)
    });
  } catch (e) {
    console.error("Failed to save", e);
  }
}

export async function saveCustomQuestionsFromJSON(questions) {
  for (const q of questions) {
    await saveCustomQuestion({ ...q, id: String(Date.now() + Math.random()) });
  }
}

export async function deleteCustomQuestion(id) {
  try {
    await fetch('/api/questions/' + id, { method: 'DELETE' });
  } catch (e) {
    console.error("Failed to delete", e);
  }
}

export async function getQuizHistory() {
  try {
    const res = await fetch('/api/history');
    if (!res.ok) return [];
    return await res.json();
  } catch (e) {
    console.error(e);
    return [];
  }
}

export async function saveQuizResult(result) {
  try {
    await fetch('/api/history', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(result)
    });
  } catch (e) {
    console.error("Failed to save result", e);
  }
}

export const CATEGORIES = [
  "variables", "functions", "loops", "arrays", "objects",
  "promises", "events", "dom", "closures", "general"
];