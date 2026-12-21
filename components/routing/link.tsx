import { Link as TanStackLink } from "@tanstack/react-router";
import type { AnchorHTMLAttributes, ReactElement } from "react";

type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
	href: string;
};

export default function Link({ href, ...props }: LinkProps): ReactElement {
	if (/^(https?:|mailto:|tel:|#)/.test(href)) {
		return (
			<a href={href} {...props}>
				{props.children}
			</a>
		);
	}

	return (
		<TanStackLink
			to={href as "/"}
			activeOptions={href === "/dashboard" ? { exact: true } : undefined}
			{...props}
		/>
	);
}
