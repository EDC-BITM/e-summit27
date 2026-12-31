// Registration is an email to EDC until there is a form to link to.
const body = (event: string) => [
  "Hello EDC BIT Mesra,",
  "",
  "I’d like to register for E-Summit 2027.",
  "",
  "Name: ",
  "Phone: ",
  "College or organisation: ",
  "Events of interest: " + event,
].join("\r\n");

export const registerFor = (event = "") =>
  "mailto:edc-bitmesra@bitmesra.ac.in?subject=" +
  encodeURIComponent("E-Summit 2027 registration request") +
  "&body=" +
  encodeURIComponent(body(event));

export const registerLink = registerFor();
