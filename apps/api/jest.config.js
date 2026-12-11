module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/test'],
  // DB тестүүд нэг uram_test санг хуваалцдаг тул зэрэгцээ биш, ээлжлэн ажиллуулна
  maxWorkers: 1,
};
