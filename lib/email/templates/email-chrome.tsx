import {
	Body,
	Button,
	Container,
	Head,
	Heading,
	Hr,
	Html,
	Img,
	Link,
	Preview,
	Section,
	Text,
} from "@react-email/components";
import type { ReactNode } from "react";

const ink = "#111428";
const muted = "#5c5a70";
const paper = "#f5f6fc";
const card = "#fdfdff";
const line = "#d9dbe8";

export function EmailChrome({
	preview,
	title,
	children,
}: {
	preview: string;
	title: string;
	children: ReactNode;
}) {
	return (
		<Html>
			<Head />
			<Preview>{preview}</Preview>
			<Body
				style={{
					margin: "auto",
					backgroundColor: paper,
					color: ink,
					fontFamily: "Geist, Helvetica, Arial, sans-serif",
					padding: "8px",
				}}
			>
				<Container
					style={{
						margin: "40px auto",
						maxWidth: "465px",
						backgroundColor: card,
						border: `1px solid ${line}`,
						borderRadius: "8px",
						padding: "24px",
					}}
				>
					<Img
						src="https://semforge.local/marque/lockup-couleur.svg"
						alt="Semforge"
						height="28"
						style={{ margin: "0 auto 24px" }}
					/>
					<Heading
						style={{
							margin: "0 0 16px",
							padding: 0,
							textAlign: "center",
							fontSize: "22px",
							fontWeight: 500,
							color: ink,
						}}
					>
						{title}
					</Heading>
					{children}
					<Hr
						style={{
							margin: "26px 0",
							border: "none",
							borderTop: `1px solid ${line}`,
						}}
					/>
					<Text style={{ fontSize: "12px", lineHeight: "20px", color: muted }}>
						Semforge · signed MRR for European SaaS editors
					</Text>
				</Container>
			</Body>
		</Html>
	);
}

export function EmailText({ children }: { children: ReactNode }) {
	return (
		<Text style={{ fontSize: "14px", lineHeight: "24px", color: ink }}>
			{children}
		</Text>
	);
}

export function EmailAction({ href, label }: { href: string; label: string }) {
	return (
		<Section style={{ margin: "32px 0", textAlign: "center" }}>
			<Button
				href={href}
				style={{
					backgroundColor: ink,
					color: "#fafaf4",
					borderRadius: "6px",
					padding: "12px 20px",
					fontSize: "14px",
					fontWeight: 500,
					textDecoration: "none",
				}}
			>
				{label}
			</Button>
		</Section>
	);
}

export function EmailLink({ href }: { href: string }) {
	return (
		<EmailText>
			or copy and paste this URL into your browser:{" "}
			<Link href={href} style={{ color: ink, wordBreak: "break-all" }}>
				{href}
			</Link>
		</EmailText>
	);
}
