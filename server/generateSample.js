import xlsx from 'xlsx';

const data = [
  { Name: "Sample Student One", Roll_Number: "SAMPLE001", DOB: "01/01/2000", Department: "CSE", Year: "Final", Email: "student1@example.com", Phone: "0000000000", Fee_Total: 100000 },
  { Name: "Sample Student Two", Roll_Number: "SAMPLE002", DOB: "01/01/2000", Department: "IT", Year: "Third", Email: "student2@example.com", Phone: "0000000000", Fee_Total: 60000 },
  { Name: "Sample Student Three", Roll_Number: "SAMPLE003", DOB: "01/01/2000", Department: "ECE", Year: "Final", Email: "student3@example.com", Phone: "0000000000", Fee_Total: 45000 }
];

const worksheet = xlsx.utils.json_to_sheet(data);
const workbook = xlsx.utils.book_new();
xlsx.utils.book_append_sheet(workbook, worksheet, "Students");

xlsx.writeFile(workbook, "Sample_Students.xlsx");
console.log("Sample excel file generated!");
