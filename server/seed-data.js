// Seed data for first-run DB population. Legacy shape — normalized by
// schema.js quizToDb/categoryToDb at seed time. Not used at runtime.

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
      category: "functions",
      question: {
        en: "How do you call a function named 'myFunction'?",
        ka: "როგორ გამოვიძახოთ ფუნქცია სახელით 'myFunction'?",
        ru: "Как вызвать функцию с именем 'myFunction'?"
      },
      options: {
        en: ["call myFunction()", "myFunction()", "execute myFunction", "run.myFunction()"],
        ka: ["call myFunction()", "myFunction()", "execute myFunction", "run.myFunction()"],
        ru: ["call myFunction()", "myFunction()", "execute myFunction", "run.myFunction()"]
      },
      correctIndex: 1,
      explanation: {
        en: "A function is invoked by using its name followed by parentheses.",
        ka: "ფუნქცია გამოიძახება მისი სახელისა და ფრჩხილების გამოყენებით.",
        ru: "Функция вызывается с использованием ее имени и круглых скобок."
      }
    },
    {
      category: "loops",
      question: {
        en: "Which loop executes at least once even if the condition is false?",
        ka: "რომელი ციკლი სრულდება ერთხელ მაინც, მაშინაც კი, თუ პირობა მცდარია?",
        ru: "Какой цикл выполняется хотя бы один раз, даже если условие ложно?"
      },
      options: {
        en: ["for loop", "while loop", "do...while loop", "foreach loop"],
        ka: ["for loop", "while loop", "do...while loop", "foreach loop"],
        ru: ["for loop", "while loop", "do...while loop", "foreach loop"]
      },
      correctIndex: 2,
      explanation: {
        en: "The do...while loop block is executed once before the condition is tested.",
        ka: "do...while ციკლის ბლოკი სრულდება ერთხელ, სანამ მოხდება პირობის შემოწმება.",
        ru: "Блок цикла do...while выполняется один раз перед проверкой условия."
      }
    },
    {
      category: "arrays",
      question: {
        en: "Which method adds a new element to the end of an array?",
        ka: "რომელი მეთოდი ამატებს ახალ ელემენტს მასივის ბოლოში?",
        ru: "Какой метод добавляет новый элемент в конец массива?"
      },
      options: {
        en: ["push()", "pop()", "shift()", "unshift()"],
        ka: ["push()", "pop()", "shift()", "unshift()"],
        ru: ["push()", "pop()", "shift()", "unshift()"]
      },
      correctIndex: 0,
      explanation: {
        en: "The push() method adds one or more elements to the end of an array.",
        ka: "push() მეთოდი ამატებს ერთ ან მეტ ელემენტს მასივის ბოლოში.",
        ru: "Метод push() добавляет один или несколько элементов в конец массива."
      }
    },
    {
      category: "objects",
      question: {
        en: "How do you access the 'name' property of an object 'user'?",
        ka: "როგორ მივწვდეთ 'user' ობიექტის 'name' თვისებას?",
        ru: "Как получить доступ к свойству 'name' объекта 'user'?"
      },
      options: {
        en: ["user['name']", "user.name", "Both of above", "user->name"],
        ka: ["user['name']", "user.name", "ორივე ზემოთ ჩამოთვლილი", "user->name"],
        ru: ["user['name']", "user.name", "Оба варианта выше", "user->name"]
      },
      correctIndex: 2,
      explanation: {
        en: "Object properties can be accessed using both dot notation and bracket notation.",
        ka: "ობიექტის თვისებებთან წვდომა შესაძლებელია როგორც წერტილის, ისე კვადრატული ფრჩხილების გამოყენებით.",
        ru: "К свойствам объекта можно обращаться как через точку, так и через квадратные скобки."
      }
    },
    {
      category: "events",
      question: {
        en: "Which method is used to attach an event handler to an element?",
        ka: "რომელი მეთოდი გამოიყენება ელემენტზე ივენთის მისაბმელად?",
        ru: "Какой метод используется для привязки обработчика событий к элементу?"
      },
      options: {
        en: ["addListener()", "attachEvent()", "addEventListener()", "onEvent()"],
        ka: ["addListener()", "attachEvent()", "addEventListener()", "onEvent()"],
        ru: ["addListener()", "attachEvent()", "addEventListener()", "onEvent()"]
      },
      correctIndex: 2,
      explanation: {
        en: "addEventListener() is the standard method to register an event listener.",
        ka: "addEventListener() არის სტანდარტული მეთოდი ივენთის დასარეგისტრირებლად.",
        ru: "addEventListener() — это стандартный метод регистрации обработчика событий."
      }
    },
    {
      category: "dom",
      question: {
        en: "What does DOM stand for?",
        ka: "რას ნიშნავს DOM?",
        ru: "Что означает DOM?"
      },
      options: {
        en: ["Document Object Model", "Data Object Model", "Digital Objects Management", "Document Order Model"],
        ka: ["Document Object Model", "Data Object Model", "Digital Objects Management", "Document Order Model"],
        ru: ["Document Object Model", "Data Object Model", "Digital Objects Management", "Document Order Model"]
      },
      correctIndex: 0,
      explanation: {
        en: "DOM is an API for HTML and XML documents.",
        ka: "DOM არის API HTML და XML დოკუმენტებისთვის.",
        ru: "DOM — это API для HTML и XML документов."
      }
    },
    {
      category: "dom",
      question: {
        en: "Which method selects an element by its ID?",
        ka: "რომელი მეთოდი ირჩევს ელემენტს მისი ID-ით?",
        ru: "Какой метод выбирает элемент по его ID?"
      },
      options: {
        en: ["getElementByClassName()", "querySelector()", "getElementById()", "findId()"],
        ka: ["getElementByClassName()", "querySelector()", "getElementById()", "findId()"],
        ru: ["getElementByClassName()", "querySelector()", "getElementById()", "findId()"]
      },
      correctIndex: 2,
      explanation: {
        en: "getElementById() is the most efficient way to get a specific element.",
        ka: "getElementById() არის ყველაზე ეფექტური გზა კონკრეტული ელემენტის მისაღებად.",
        ru: "getElementById() — самый эффективный способ получить конкретный элемент."
      }
    },
    {
      category: "general",
      question: {
        en: "Which organization defines the JavaScript standard?",
        ka: "რომელი ორგანიზაცია განსაზღვრავს JavaScript-ის სტანდარტს?",
        ru: "Какая организация определяет стандарт JavaScript?"
      },
      options: {
        en: ["W3C", "ECMA International", "Google", "Mozilla"],
        ka: ["W3C", "ECMA International", "Google", "Mozilla"],
        ru: ["W3C", "ECMA International", "Google", "Mozilla"]
      },
      correctIndex: 1,
      explanation: {
        en: "ECMA International maintains the ECMAScript standard.",
        ka: "ECMA International აწესებს ECMAScript სტანდარტს.",
        ru: "ECMA International поддерживает стандарт ECMAScript."
      }
    },
    {
      category: "general",
      question: {
        en: "Is JavaScript a case-sensitive language?",
        ka: "არის თუ არა JavaScript რეგისტრზე მგრძნობიარე (case-sensitive) ენა?",
        ru: "Является ли JavaScript языком, чувствительным к регистру?"
      },
      options: {
        en: ["Yes", "No", "Only for variables", "Only for strings"],
        ka: ["დიახ", "არა", "მხოლოდ ცვლადებისთვის", "მხოლოდ სტრინგებისთვის"],
        ru: ["Да", "Нет", "Только для переменных", "Только для строк"]
      },
      correctIndex: 0,
      explanation: {
        en: "JavaScript is case-sensitive (e.g., 'myVar' and 'myvar' are different).",
        ka: "JavaScript რეგისტრზე მგრძნობიარეა (მაგ: 'A' და 'a' სხვადასხვაა).",
        ru: "JavaScript чувствителен к регистру (например, 'myVar' и 'myvar' — это разные вещи)."
      }
    }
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
    category: "variables",
    question: {
      en: "Which of these is NOT a primitive data type in JavaScript?",
      ka: "ჩამოთვლილთაგან რომელი არ არის პრიმიტიული მონაცემთა ტიპი JavaScript-ში?",
      ru: "Что из этого НЕ является примитивным типом данных в JavaScript?"
    },
    options: {
      en: ["String", "Boolean", "Object", "Symbol"],
      ka: ["String", "Boolean", "Object", "Symbol"],
      ru: ["String", "Boolean", "Object", "Symbol"]
    },
    correctIndex: 2,
    explanation: {
      en: "Objects are reference types, not primitive types.",
      ka: "ობიექტები რეფერენს ტიპებია და არ მიეკუთვნება პრიმიტიულ ტიპებს.",
      ru: "Объекты являются ссылочными типами, а не примитивными."
    }
  },
  {
    category: "functions",
    question: {
      en: "What is the correct syntax for an Arrow Function?",
      ka: "როგორია 'Arrow Function'-ის სწორი სინტაქსი?",
      ru: "Каков правильный синтаксис стрелочной функции?"
    },
    options: {
      en: ["function => {}", "() => {}", "=> function()", "func => {}"],
      ka: ["function => {}", "() => {}", "=> function()", "func => {}"],
      ru: ["function => {}", "() => {}", "=> function()", "func => {}"]
    },
    correctIndex: 1,
    explanation: {
      en: "Arrow functions provide a shorter syntax for writing functions.",
      ka: "Arrow ფუნქციები გვთავაზობს ფუნქციის წერის უფრო მოკლე სინტაქსს.",
      ru: "Стрелочные функции обеспечивают более краткий синтаксис для написания функций."
    }
  },
  {
    category: "loops",
    question: {
      en: "How do you break out of a loop in JavaScript?",
      ka: "როგორ გამოვიდეთ ციკლიდან JavaScript-ში?",
      ru: "Как прервать выполнение цикла в JavaScript?"
    },
    options: {
      en: ["stop", "exit", "break", "return"],
      ka: ["stop", "exit", "break", "return"],
      ru: ["stop", "exit", "break", "return"]
    },
    correctIndex: 2,
    explanation: {
      en: "The 'break' keyword is used to terminate a loop immediately.",
      ka: "'break' საკვანძო სიტყვა გამოიყენება ციკლის დაუყოვნებლივ შესაწყვეტად.",
      ru: "Ключевое слово 'break' используется для немедленного прекращения цикла."
    }
  },
  {
    category: "loops",
    question: {
      en: "Which keyword skips the current iteration of a loop?",
      ka: "რომელი საკვანძო სიტყვა გამოტოვებს ციკლის მიმდინარე იტერაციას?",
      ru: "Какое ключевое слово пропускает текущую итерацию цикла?"
    },
    options: {
      en: ["skip", "pass", "continue", "next"],
      ka: ["skip", "pass", "continue", "next"],
      ru: ["skip", "pass", "continue", "next"]
    },
    correctIndex: 2,
    explanation: {
      en: "The 'continue' statement breaks one iteration and continues with the next.",
      ka: "'continue' ოპერატორი წყვეტს ერთ იტერაციას და აგრძელებს შემდეგით.",
      ru: "Оператор 'continue' прерывает одну итерацию и переходит к следующей."
    }
  },
  {
    category: "arrays",
    question: {
      en: "What is the first index position in a JavaScript array?",
      ka: "რა არის პირველი ინდექსის პოზიცია JavaScript მასივში?",
      ru: "Какова позиция первого индекса в массиве JavaScript?"
    },
    options: {
      en: ["1", "0", "-1", "any"],
      ka: ["1", "0", "-1", "any"],
      ru: ["1", "0", "-1", "any"]
    },
    correctIndex: 1,
    explanation: {
      en: "JavaScript arrays are zero-indexed, meaning the first element is at index 0.",
      ka: "JavaScript მასივების ინდექსაცია იწყება ნულიდან.",
      ru: "Индексация массивов в JavaScript начинается с нуля."
    }
  },
  {
    category: "objects",
    question: {
      en: "Which keyword refers to the object it belongs to in a method?",
      ka: "რომელი საკვანძო სიტყვა მიუთითებს ობიექტზე, რომელსაც ის ეკუთვნის მეთოდის შიგნით?",
      ru: "Какое ключевое слово ссылается на объект, которому оно принадлежит в методе?"
    },
    options: {
      en: ["this", "self", "object", "parent"],
      ka: ["this", "self", "object", "parent"],
      ru: ["this", "self", "object", "parent"]
    },
    correctIndex: 0,
    explanation: {
      en: "The 'this' keyword refers to the current object context.",
      ka: "'this' საკვანძო სიტყვა მიუთითებს მიმდინარე ობიექტის კონტექსტზე.",
      ru: "Ключевое слово 'this' ссылается на контекст текущего объекта."
    }
  },
  {
    category: "promises",
    question: {
      en: "What are the three states of a JavaScript Promise?",
      ka: "რა არის JavaScript Promise-ის სამი მდგომარეობა?",
      ru: "Каковы три состояния JavaScript Promise?"
    },
    options: {
      en: ["Pending, Fulfilled, Rejected", "Start, Process, End", "Wait, Success, Error", "Open, Close, Pending"],
      ka: ["Pending, Fulfilled, Rejected", "Start, Process, End", "Wait, Success, Error", "Open, Close, Pending"],
      ru: ["Pending, Fulfilled, Rejected", "Start, Process, End", "Wait, Success, Error", "Open, Close, Pending"]
    },
    correctIndex: 0,
    explanation: {
      en: "A Promise is always in one of these three states.",
      ka: "პრომისი ყოველთვის არის სამიდან ერთ-ერთ მდგომარეობაში.",
      ru: "Promise всегда находится в одном из этих трех состояний."
    }
  },
  {
    category: "promises",
    question: {
      en: "Which keyword waits for a Promise inside an async function?",
      ka: "რომელი საკვანძო სიტყვა ელოდება პრომისის შესრულებას async ფუნქციის შიგნით?",
      ru: "Какое ключевое слово ожидает выполнения Promise внутри async функции?"
    },
    options: {
      en: ["wait", "yield", "await", "pause"],
      ka: ["wait", "yield", "await", "pause"],
      ru: ["wait", "yield", "await", "pause"]
    },
    correctIndex: 2,
    explanation: {
      en: "The 'await' keyword pauses the execution of an async function until the Promise is resolved.",
      ka: "'await' აჩერებს async ფუნქციის შესრულებას პრომისის დასრულებამდე.",
      ru: "Ключевое слово 'await' приостанавливает выполнение async функции до завершения Promise."
    }
  },
  {
    category: "events",
    question: {
      en: "How do you stop the default action of an event?",
      ka: "როგორ ვაჩერებთ ივენთის სტანდარტულ ქმედებას?",
      ru: "Как остановить стандартное действие события?"
    },
    options: {
      en: ["event.stop()", "event.preventDefault()", "event.halt()", "event.block()"],
      ka: ["event.stop()", "event.preventDefault()", "event.halt()", "event.block()"],
      ru: ["event.stop()", "event.preventDefault()", "event.halt()", "event.block()"]
    },
    correctIndex: 1,
    explanation: {
      en: "preventDefault() cancels the event if it is cancelable.",
      ka: "preventDefault() აჩერებს ივენთის დეფოლტ ქმედებას (მაგალითად ლინკზე გადასვლას).",
      ru: "preventDefault() отменяет событие, если оно отменяемое."
    }
  },
  {
    category: "events",
    question: {
      en: "What is it called when an event travels from the target up to the root?",
      ka: "რა ეწოდება პროცესს, როცა ივენთი ვრცელდება მიზნიდან ზემოთ root-ისკენ?",
      ru: "Как называется процесс, когда событие распространяется от цели вверх к корню?"
    },
    options: {
      en: ["Capturing", "Bubbling", "Floating", "Sinking"],
      ka: ["Capturing", "Bubbling", "Floating", "Sinking"],
      ru: ["Capturing", "Bubbling", "Floating", "Sinking"]
    },
    correctIndex: 1,
    explanation: {
      en: "Event bubbling means the event starts at the element and bubbles up to the window.",
      ka: "Event bubbling ნიშნავს, რომ ივენთი იწყება ელემენტიდან და 'ამოდის' ზემოთ ფანჯარამდე.",
      ru: "Всплытие событий означает, что событие начинается у элемента и всплывает до окна."
    }
  },
  {
    category: "dom",
    question: {
      en: "How can you change the text of an HTML element?",
      ka: "როგორ შეგიძლიათ შეცვალოთ HTML ელემენტის ტექსტი?",
      ru: "Как можно изменить текст HTML-элемента?"
    },
    options: {
      en: ["innerText", "textContent", "Both of above", "value"],
      ka: ["innerText", "textContent", "ორივე ზემოთ ჩამოთვლილი", "value"],
      ru: ["innerText", "textContent", "Оба варианта выше", "value"]
    },
    correctIndex: 2,
    explanation: {
      en: "Both innerText and textContent can be used to modify text.",
      ka: "ორივე მათგანი (innerText, textContent) გამოიყენება ტექსტის შესაცვლელად.",
      ru: "И innerText, и textContent можно использовать для изменения текста."
    }
  },
  {
    category: "general",
    question: {
      en: "What is the result of '1' + 1 in JavaScript?",
      ka: "რა არის '1' + 1-ის შედეგი JavaScript-ში?",
      ru: "Каков результат '1' + 1 в JavaScript?"
    },
    options: {
      en: ["2", "11", "NaN", "Error"],
      ka: ["2", "11", "NaN", "Error"],
      ru: ["2", "11", "NaN", "Error"]
    },
    correctIndex: 1,
      explanation: {
        en: "Adding a number to a string results in string concatenation.",
        ka: "რიცხვის მიმატება სტრინგზე იწვევს მათ გადაბმას (კონკატენაციას).",
        ru: "Прибавление числа к строке приводит к конкатенации строк."
      }
    }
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
    category: "functions",
    question: {
      en: "What is a function passed as an argument to another function called?",
      ka: "რა ეწოდება ფუნქციას, რომელიც არგუმენტად გადაეცემა სხვა ფუნქციას?",
      ru: "Как называется функция, передаваемая в качестве аргумента другой функции?"
    },
    options: {
      en: ["Callback", "Inner function", "Method", "Constructor"],
      ka: ["Callback", "Inner function", "Method", "Constructor"],
      ru: ["Callback", "Inner function", "Method", "Constructor"]
    },
    correctIndex: 0,
    explanation: {
      en: "A callback function is a function executed after another function has finished.",
      ka: "Callback ფუნქცია არის ფუნქცია, რომელიც სრულდება მას შემდეგ, რაც სხვა ფუნქცია დაასრულებს მუშაობას.",
      ru: "Колбэк-функция — это функция, которая выполняется после завершения другой функции."
    }
  },
  {
    category: "arrays",
    question: {
      en: "Which method creates a new array with all elements that pass a test?",
      ka: "რომელი მეთოდი ქმნის ახალ მასივს იმ ელემენტებით, რომლებიც გადიან ტესტს?",
      ru: "Какой метод создает новый массив со всеми элементами, прошедшими проверку?"
    },
    options: {
      en: ["map()", "forEach()", "filter()", "reduce()"],
      ka: ["map()", "forEach()", "filter()", "reduce()"],
      ru: ["map()", "forEach()", "filter()", "reduce()"]
    },
    correctIndex: 2,
    explanation: {
      en: "The filter() method creates a new array with all elements that pass the criteria.",
      ka: "filter() მეთოდი ქმნის ახალ მასივს მხოლოდ იმ ელემენტებისგან, რომლებიც აკმაყოფილებენ პირობას.",
      ru: "Метод filter() создает новый массив со всеми элементами, подходящими под условие."
    }
  },
  {
    category: "objects",
    question: {
      en: "Which method is used to copy all enumerable properties from one object to another?",
      ka: "რომელი მეთოდი გამოიყენება ერთი ობიექტიდან მეორეში ყველა თვისების გადასაკოპირებლად?",
      ru: "Какой метод используется для копирования свойств из одного объекта в другой?"
    },
    options: {
      en: ["Object.copy()", "Object.assign()", "Object.clone()", "Object.merge()"],
      ka: ["Object.copy()", "Object.assign()", "Object.clone()", "Object.merge()"],
      ru: ["Object.copy()", "Object.assign()", "Object.clone()", "Object.merge()"]
    },
    correctIndex: 1,
    explanation: {
      en: "Object.assign() copies properties from source objects to a target object.",
      ka: "Object.assign() აკოპირებს თვისებებს წყარო ობიექტიდან სამიზნე ობიექტში.",
      ru: "Object.assign() копирует свойства из исходных объектов в целевой объект."
    }
  },
  {
    category: "promises",
    question: {
      en: "Which method is used to handle Promise rejections?",
      ka: "რომელი მეთოდი გამოიყენება პრომისის უარყოფის (rejection) დასამუშავებლად?",
      ru: "Какой метод используется для обработки отклонений Promise?"
    },
    options: {
      en: ["then()", "finally()", "catch()", "error()"],
      ka: ["then()", "finally()", "catch()", "error()"],
      ru: ["then()", "finally()", "catch()", "error()"]
    },
    correctIndex: 2,
    explanation: {
      en: "The .catch() method is used to handle errors or rejected promises.",
      ka: ".catch() მეთოდი გამოიყენება შეცდომების ან უარყოფილი პრომისების დასამუშავებლად.",
      ru: "Метод .catch() используется для обработки ошибок или отклоненных промисов."
    }
  },
  {
    category: "closures",
    question: {
      en: "What is a closure in JavaScript?",
      ka: "რა არის Closure (ჩაკეტვა) JavaScript-ში?",
      ru: "Что такое замыкание в JavaScript?"
    },
    options: {
      en: ["A way to close a function", "A function with its lexical environment", "A private variable", "A type of error"],
      ka: ["ფუნქციის დახურვის გზა", "ფუნქცია მის ლექსიკურ გარემოსთან ერთად", "პრივატული ცვლადი", "შეცდომის ტიპი"],
      ru: ["Способ закрыть функцию", "Функция вместе со своим лексическим окружением", "Приватная переменная", "Тип ошибки"]
    },
    correctIndex: 1,
    explanation: {
      en: "A closure gives access to an outer function's scope from an inner function.",
      ka: "Closure გაძლევთ წვდომას გარე ფუნქციის სკოუპზე შიდა ფუნქციიდან.",
      ru: "Замыкание дает доступ к области видимости внешней функции из внутренней функции."
    }
  },
  {
    category: "closures",
    question: {
      en: "Why are closures useful for data privacy?",
      ka: "რატომ არის Closure სასარგებლო მონაცემთა პრივატულობისთვის?",
      ru: "Почему замыкания полезны для конфиденциальности данных?"
    },
    options: {
      en: ["They hide variables from the global scope", "They encrypt data", "They delete variables", "They make code run faster"],
      ka: ["ისინი მალავენ ცვლადებს გლობალური სკოუპიდან", "ისინი აკეთებენ მონაცემთა ენკრიპციას", "ისინი შლიან ცვლადებს", "ისინი კოდს უფრო სწრაფს ხდიან"],
      ru: ["Они скрывают переменные из глобальной области видимости", "Они шифруют данные", "Они удаляют переменные", "Они ускоряют выполнение кода"]
    },
    correctIndex: 0,
    explanation: {
      en: "Closures allow creating private variables that cannot be accessed from outside.",
      ka: "Closure-ები საშუალებას გვაძლევს შევქმნათ პრივატული ცვლადები, რომლებთან წვდომაც გარედან შეუძლებელია.",
      ru: "Замыкания позволяют создавать приватные переменные, к которым нельзя получить доступ извне."
    }
  },
  {
    category: "closures",
    question: {
      en: "When is a closure created?",
      ka: "როდის იქმნება Closure?",
      ru: "Когда создается замыкание?"
    },
    options: {
      en: ["When a function is called", "When a function is defined inside another function", "When the page loads", "Only in strict mode"],
      ka: ["როცა ფუნქცია გამოიძახება", "როცა ფუნქცია განისაზღვრება სხვა ფუნქციის შიგნით", "გვერდის ჩატვირთვისას", "მხოლოდ strict mode-ში"],
      ru: ["При вызове функции", "Когда функция определяется внутри другой функции", "При загрузке страницы", "Только в строгом режиме"]
    },
    correctIndex: 1,
      explanation: {
        en: "A closure is formed whenever a function is defined within another function's scope.",
        ka: "Closure ფორმირდება ყოველთვის, როცა ფუნქცია განისაზღვრება სხვა ფუნქციის შიგნით.",
        ru: "Замыкание формируется всякий раз, когда функция определяется в области видимости другой функции."
      }
    }
  ]
};

const CATEGORIES = [
  "variables", "functions", "loops", "arrays", "objects",
  "promises", "events", "dom", "closures", "general"
];

const fillBlankQuestions = {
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

export { defaultQuestions, CATEGORIES, fillBlankQuestions };
