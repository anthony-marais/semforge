import type * as React from "react";

import { EmailAction, EmailChrome, EmailLink, EmailText } from "./email-chrome";

export type VerifyEmailAddressEmailProps = {
	name: string;
	verificationLink: string;
};

function VerifyEmailAddressEmail({
	name,
	verificationLink,
}: VerifyEmailAddressEmailProps): React.JSX.Element {
	return (
		<EmailChrome preview="Verify your Semforge email" title="Verify your email">
			<EmailText>Hello {name},</EmailText>
			<EmailText>
				Confirm this address to finish creating your Semforge account.
			</EmailText>
			<EmailAction href={verificationLink} label="Verify email" />
			<EmailLink href={verificationLink} />
			<EmailText>
				If you did not create this account, ignore this message.
			</EmailText>
		</EmailChrome>
	);
}

VerifyEmailAddressEmail.PreviewProps = {
	name: "Alex Martin",
	verificationLink: "https://example.com/verify-email",
} satisfies VerifyEmailAddressEmailProps;

export default VerifyEmailAddressEmail;
export { VerifyEmailAddressEmail };
