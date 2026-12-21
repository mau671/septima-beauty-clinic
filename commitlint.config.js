export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'scope-enum': [
      2,
      'always',
      ['web', 'api', 'db', 'ui', 'shared', 'config', 'docs', 'deps', 'repo', 'ci'],
    ],
    'subject-case': [2, 'always', 'lower-case'],
  },
}
