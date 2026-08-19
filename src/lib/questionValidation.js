const SUPPORTED_LANGS = ['en', 'ka', 'ru'];
const ALLOWED_DIFFICULTIES = new Set(['beginner', 'intermediate', 'advanced']);

const isPlainObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const isNonEmptyString = (value) =>
  typeof value === 'string' && value.trim().length > 0;

const buildError = (message) => new Error(message);

const validateLocalizedText = (value, path) => {
  if (isNonEmptyString(value)) return;

  if (!isPlainObject(value)) {
    throw buildError(`${path} must be a string or a localized object with en/ka/ru keys.`);
  }

  for (const lang of SUPPORTED_LANGS) {
    if (!isNonEmptyString(value[lang])) {
      throw buildError(`${path} must include non-empty "${lang}" text.`);
    }
  }
};

const validateLocalizedOptions = (value, path) => {
  if (!isPlainObject(value)) {
    throw buildError(`${path} must be a localized object with en/ka/ru arrays.`);
  }

  let length = null;
  for (const lang of SUPPORTED_LANGS) {
    if (!Array.isArray(value[lang])) {
      throw buildError(`${path}.${lang} must be an array.`);
    }
    if (value[lang].length < 2) {
      throw buildError(`${path}.${lang} must contain at least 2 options.`);
    }
    if (length === null) {
      length = value[lang].length;
    } else if (value[lang].length !== length) {
      throw buildError(`${path} language arrays must have the same length.`);
    }
    for (const option of value[lang]) {
      if (!isNonEmptyString(option)) {
        throw buildError(`${path}.${lang} contains an empty option.`);
      }
    }
  }

  return length ?? 0;
};

const validateAnswerArray = (value, path) => {
  if (!Array.isArray(value) || value.length === 0) {
    throw buildError(`${path} must be a non-empty array.`);
  }
  for (const answer of value) {
    if (!isNonEmptyString(answer)) {
      throw buildError(`${path} contains an empty answer.`);
    }
  }
};

const validateWordBank = (value, answers, path) => {
  if (!Array.isArray(value) || value.length === 0) {
    throw buildError(`${path} must be a non-empty array.`);
  }
  for (const word of value) {
    if (!isNonEmptyString(word)) {
      throw buildError(`${path} contains an empty word.`);
    }
  }
  for (const answer of answers) {
    if (!value.includes(answer)) {
      throw buildError(`${path} must include every answer value.`);
    }
  }
};

const validateTemplate = (template, answersLength) => {
  if (!isNonEmptyString(template)) {
    throw buildError('template must be a non-empty string.');
  }

  const found = new Set();
  const regex = /\{\{(\d+)\}\}/g;
  let match;
  while ((match = regex.exec(template)) !== null) {
    found.add(Number(match[1]));
  }

  for (let index = 0; index < answersLength; index += 1) {
    if (!found.has(index)) {
      throw buildError(`template must include placeholder "{{${index}}}".`);
    }
  }

  if (found.size !== answersLength) {
    throw buildError('template placeholders must match the answers array exactly.');
  }
}

const validateCategoryAndDifficulty = (question, path, allowedCategories = null) => {
  if (!isNonEmptyString(question.category)) {
    throw buildError(`${path}.category must be a non-empty string.`);
  }
  if (allowedCategories !== null && allowedCategories.size > 0 && !allowedCategories.has(question.category)) {
    const list = [...allowedCategories].join(', ');
    throw buildError(
      `${path}.category "${question.category}" is not a valid category for this node. Allowed: ${list}`
    );
  }
  if (!isNonEmptyString(question.difficulty) || !ALLOWED_DIFFICULTIES.has(question.difficulty)) {
    throw buildError(`${path}.difficulty must be one of: beginner, intermediate, advanced.`);
  }
};

export function validateMcqQuestion(question, index = 0, allowedCategories = null) {
  const path = `Question ${index + 1}`;
  if (!isPlainObject(question)) {
    throw buildError(`${path} must be an object.`);
  }

  validateCategoryAndDifficulty(question, path, allowedCategories);
  validateLocalizedText(question.question, `${path}.question`);
  const optionLength = validateLocalizedOptions(question.options, `${path}.options`);

  if (!Number.isInteger(question.correctIndex)) {
    throw buildError(`${path}.correctIndex must be an integer.`);
  }
  if (question.correctIndex < 0 || question.correctIndex >= optionLength) {
    throw buildError(`${path}.correctIndex must point to a valid option index.`);
  }

  validateLocalizedText(question.explanation, `${path}.explanation`);
  return question;
}

export function validateMcqQuestionBatch(questions, allowedCategorySlugs = null) {
  if (!Array.isArray(questions)) {
    throw buildError('JSON must be an array of questions.');
  }
  if (questions.length === 0) {
    throw buildError('JSON must include at least one question.');
  }
  const allowedSet = allowedCategorySlugs ? new Set(allowedCategorySlugs) : null;
  const firstDifficulty = questions[0]?.difficulty;
  questions.forEach((question, index) => {
    validateMcqQuestion(question, index, allowedSet);
    if (question.difficulty !== firstDifficulty) {
      throw buildError(`All questions in the batch must have the same difficulty level. Found both "${firstDifficulty}" and "${question.difficulty}".`);
    }
  });
  return questions;
}

export function validateFillBlankQuestion(question, index = 0) {
  const path = `Question ${index + 1}`;
  if (!isPlainObject(question)) {
    throw buildError(`${path} must be an object.`);
  }

  validateCategoryAndDifficulty(question, path);
  validateLocalizedText(question.instruction, `${path}.instruction`);
  validateTemplate(question.template, Array.isArray(question.answers) ? question.answers.length : 0);
  validateAnswerArray(question.answers, `${path}.answers`);
  validateWordBank(question.wordBank, question.answers, `${path}.wordBank`);
  validateLocalizedText(question.explanation, `${path}.explanation`);
  return question;
}

export function validateFillBlankQuestionBatch(questions) {
  if (!Array.isArray(questions)) {
    throw buildError('JSON must be an array of questions.');
  }
  if (questions.length === 0) {
    throw buildError('JSON must include at least one question.');
  }
  const firstDifficulty = questions[0]?.difficulty;
  questions.forEach((question, index) => {
    validateFillBlankQuestion(question, index);
    if (question.difficulty !== firstDifficulty) {
      throw buildError(`All questions in the batch must have the same difficulty level. Found both "${firstDifficulty}" and "${question.difficulty}".`);
    }
  });
  return questions;
}
