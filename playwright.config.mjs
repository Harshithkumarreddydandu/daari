import {defineConfig,devices} from '@playwright/test';
export default defineConfig({
  testDir:'./tests',fullyParallel:true,timeout:30000,
  use:{baseURL:'http://127.0.0.1:4173',trace:'retain-on-failure',screenshot:'only-on-failure'},
  projects:[{name:'desktop',use:{...devices['Desktop Chrome']}},{name:'mobile',use:{...devices['Pixel 7']}}],
  webServer:{command:'npm start',url:'http://127.0.0.1:4173',reuseExistingServer:false},
});
