// Registration is an email to EDC until there is a form to link to.
const body = [
  "Hello EDC BIT Mesra,",
  "",
  "I’d like to register for E-Summit 2027.",
  "",
  "Name: ",
  "Phone: ",
  "College or organisation: ",
  "Events of interest: ",
].join("\r\n");

export const registerLink =
  "mailto:edc-bitmesra@bitmesra.ac.in?subject=" +
  encodeURIComponent("E-Summit 2027 registration request") +
  "&body=" +
  encodeURIComponent(body);
