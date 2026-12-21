import type * as React from "react";

import { EmailAction, EmailChrome, EmailLink, EmailText } from "./email-chrome";

export type PasswordResetEmailProps = {
	appName: string;
	name: string;
	resetPasswordLink: string;
};

function PasswordResetEmail({
	appName,
	name,
	resetPasswordLink,
}: PasswordResetEmailProps): React.JSX.Element {
	return (
		<EmailChrome
			preview={`${appName} reset your password`}
			title="Reset your password"
		>
			<EmailText>Hello {name},</EmailText>
			<EmailText>
				Someone requested a password change for your {appName} account. If this
				was you, set a new password here:
			</EmailText>
			<EmailAction href={resetPasswordLink} label="Reset password" />
			<EmailLink href={resetPasswordLink} />
			<EmailText>
				If you did not request this, ignore this message and keep your password.
			</EmailText>
		</EmailChrome>
	);
}

PasswordResetEmail.PreviewProps = {
	appName: "Semforge",
	name: "Alex Martin",
	resetPasswordLink: "https://example.com/reset-password",
} satisfies PasswordResetEmailProps;

export default PasswordResetEmail;
export { PasswordResetEmail };
