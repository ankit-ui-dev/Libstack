const fs = require('fs');
let code = fs.readFileSync('src/components/LibraryAdminDashboard.tsx', 'utf8');

// Replace handleDisableStudent with handleDeactivateStudent
code = code.replace(/handleDisableStudent/g, 'handleDeactivateStudent');
code = code.replace(/studentToDisable/g, 'studentToDeactivate');
code = code.replace(/setStudentToDisable/g, 'setStudentToDeactivate');
code = code.replace(/setIsDisabling/g, 'setIsDeactivating');
code = code.replace(/isDisabling/g, 'isDeactivating');
code = code.replace(/status: 'disabled'/g, "status: 'inactive'");
code = code.replace(/status === 'disabled'/g, "status === 'inactive'");
code = code.replace(/status !== 'disabled'/g, "status !== 'inactive'");

code = code.replace(/Disable Student/g, 'Deactivate Student');
code = code.replace(/Disabling\.\.\./g, 'Deactivating...');

// Also in SuperAdminDashboard
let superCode = fs.readFileSync('src/components/SuperAdminDashboard.tsx', 'utf8');
superCode = superCode.replace(/status === 'disabled'/g, "status === 'inactive'");
fs.writeFileSync('src/components/SuperAdminDashboard.tsx', superCode);

fs.writeFileSync('src/components/LibraryAdminDashboard.tsx', code);
console.log("Success status patch");
