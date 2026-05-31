import * as fs from 'fs'; 
let code = fs.readFileSync('src/App.tsx', 'utf8'); 
code = code.replace(/onDeleteWeightLog=\{handleDeleteWeightLog\}/g, 'onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog}'); 
code = code.replace(/onDeleteWeightLog: \(id: string\) => void;/g, 'onDeleteWeightLog: (id: string) => void;\n  onDeleteSleepLog: (id: string) => void;'); 
code = code.replace(/onDeleteWeightLog\,/g, 'onDeleteWeightLog,\n  onDeleteSleepLog,'); 
fs.writeFileSync('src/App.tsx', code);
