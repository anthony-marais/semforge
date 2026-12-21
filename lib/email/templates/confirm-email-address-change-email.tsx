import type * as React from "react";

import { EmailAction, EmailChrome, EmailLink, EmailText } from "./email-chrome";

export type ConfirmEmailAddressChangeEmailProps = {
	name: string;
	confirmLink: string;
};

function ConfirmEmailAddressChangeEmail({
	name,
	confirmLink,
}: ConfirmEmailAddressChangeEmailProps): React.JSX.Element {
	return (
		<EmailChrome
			preview="Confirm your new email address"
			title="Confirm new email"
		>
			<EmailText>Hello {name},</EmailText>
			<EmailText>
				Confirm this address to finish changing the email on your Semforge
				account.
			</EmailText>
			<EmailAction href={confirmLink} label="Confirm new email" />
			<EmailLink href={confirmLink} />
			<EmailText>
				If you did not request this change, ignore this message.
			</EmailText>
		</EmailChrome>
	);
}

ConfirmEmailAddressChangeEmail.PreviewProps = {
	name: "Alex Martin",
	confirmLink: "https://example.com/confirm-email",
} satisfies ConfirmEmailAddressChangeEmailProps;

export default ConfirmEmailAddressChangeEmail;
export { ConfirmEmailAddressChangeEmail };
