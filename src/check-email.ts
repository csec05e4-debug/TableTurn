import { mailConfig, mailConfigurationStatus, sendEmail } from "./mail";

async function main() {
  const config = mailConfig();
  if (!config) {
    console.error(mailConfigurationStatus());
    process.exitCode = 1;
    return;
  }
  const recipient = process.argv[2]?.trim();
  if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
    console.error("Provide an email address you control with npm run email:check -- address.");
    process.exitCode = 1;
    return;
  }
  const accepted = await sendEmail(config, recipient, "TableTurn delivery check",
    "This is a TableTurn email delivery check. Confirm receipt in your inbox.");
  if (!accepted) {
    console.error("The email provider did not accept the message.");
    process.exitCode = 1;
    return;
  }
  console.log("The provider accepted the message. Confirm receipt in the recipient inbox.");
}
void main();
