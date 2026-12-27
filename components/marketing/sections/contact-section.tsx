"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod/v4";

import { MarketingFrame } from "@/components/marketing/primitives/frame";
import { PageHero } from "@/components/marketing/primitives/section-head";
import { TurnstileCaptcha } from "@/components/ui/custom/turnstile";
import {
	Form,
	FormControl,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from "@/components/ui/form";
import { useTurnstile } from "@/hooks/use-turnstile";
import { logger } from "@/lib/logger";
import { type Localized, type MarketingLocale } from "@/lib/marketing/i18n";
import { cn } from "@/lib/utils";
import { trpc } from "@/trpc/client";

const contactFormSchema = z.object({
	firstName: z.string().min(1, "First name is required"),
	lastName: z.string().min(1, "Last name is required"),
	email: z.email("Invalid email address"),
	message: z.string().min(10, "Message must be at least 10 characters"),
});

type ContactFormValues = z.infer<typeof contactFormSchema>;

const COPY: Localized<{
	kicker: string;
	title: string;
	lead: string;
	questions: string[];
	firstName: string;
	lastName: string;
	email: string;
	message: string;
	placeholder: string;
	submit: string;
	sending: string;
	success: string;
	error: string;
}> = {
	en: {
		kicker: "Contact",
		title: "Talk about your project",
		lead: "A 30-minute call is enough. Rough answers to these four questions are fine.",
		questions: [
			"Which figure must someone sign before it goes out?",
			"Which sources already disagree on that figure?",
			"Who signs, and who only reads?",
			"Postgres, MySQL, Stripe, HubSpot, CSV, or documents — and who opens access?",
		],
		firstName: "First name",
		lastName: "Last name",
		email: "Email",
		message: "Your answers",
		placeholder: "The gap, who signs, the sources, the date.",
		submit: "Send",
		sending: "Sending…",
		success: "Message sent. We will get back to you.",
		error: "Something went wrong. Please try again.",
	},
	fr: {
		kicker: "Contact",
		title: "Parler de votre projet",
		lead: "Un appel de 30 minutes suffit. Des réponses approximatives à ces quatre questions suffisent.",
		questions: [
			"Quel chiffre quelqu’un doit-il signer avant de l’envoyer ?",
			"Quelles sources divergent déjà sur ce chiffre ?",
			"Qui signe, et qui lit seulement ?",
			"Postgres, MySQL, Stripe, HubSpot, CSV ou documents — et qui ouvre l’accès ?",
		],
		firstName: "Prénom",
		lastName: "Nom",
		email: "E-mail",
		message: "Vos réponses",
		placeholder: "L’écart, qui signe, les sources, la date.",
		submit: "Envoyer",
		sending: "Envoi…",
		success: "Message envoyé. Nous revenons vers vous.",
		error: "Un problème est survenu. Réessayez.",
	},
};

const fieldClass =
	"flex h-10 w-full rounded-md border border-marketing-border bg-marketing-bg-elevated px-3 py-2 text-sm text-marketing-fg outline-none placeholder:text-marketing-fg-subtle focus:border-marketing-signal";

export function ContactSection({
	locale = "en",
}: {
	locale?: MarketingLocale;
}) {
	const copy = COPY[locale];
	const {
		turnstileRef,
		captchaToken,
		captchaEnabled,
		resetCaptcha,
		handleSuccess,
		handleError,
		handleExpire,
	} = useTurnstile();

	const form = useForm<ContactFormValues>({
		resolver: zodResolver(contactFormSchema),
		defaultValues: {
			firstName: "",
			lastName: "",
			email: "",
			message: "",
		},
	});

	const submitMutation = trpc.contact.submit.useMutation({
		onSuccess: () => {
			toast.success(copy.success);
			form.reset();
			resetCaptcha();
		},
		onError: (error) => {
			logger.error({ error }, "Contact form failed");
			toast.error(error.message || copy.error);
			resetCaptcha();
		},
	});

	const onSubmit = (data: ContactFormValues) => {
		submitMutation.mutate({
			...data,
			captchaToken: captchaEnabled ? captchaToken : undefined,
		});
	};

	return (
		<>
			<PageHero
				id="contact"
				kicker={copy.kicker}
				title={copy.title}
				lead={copy.lead}
			/>
			<MarketingFrame className="grid gap-12 px-6 pb-20 lg:grid-cols-2 lg:px-10">
				<ol className="space-y-4">
					{copy.questions.map((question, index) => (
						<li key={question} className="flex gap-3 text-sm leading-6">
							<span className="font-mono text-xs text-marketing-signal">
								{String(index + 1).padStart(2, "0")}
							</span>
							<span className="text-marketing-fg">{question}</span>
						</li>
					))}
				</ol>
				<div className="marketing-surface p-6">
					<Form {...form}>
						<form
							onSubmit={form.handleSubmit(onSubmit)}
							className="flex flex-col gap-5"
						>
							<div className="grid gap-4 sm:grid-cols-2">
								<FormField
									control={form.control}
									name="firstName"
									render={({ field }) => (
										<FormItem>
											<FormLabel>{copy.firstName}</FormLabel>
											<FormControl>
												<input
													autoComplete="given-name"
													className={fieldClass}
													{...field}
												/>
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>
								<FormField
									control={form.control}
									name="lastName"
									render={({ field }) => (
										<FormItem>
											<FormLabel>{copy.lastName}</FormLabel>
											<FormControl>
												<input
													autoComplete="family-name"
													className={fieldClass}
													{...field}
												/>
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>
							</div>
							<FormField
								control={form.control}
								name="email"
								render={({ field }) => (
									<FormItem>
										<FormLabel>{copy.email}</FormLabel>
										<FormControl>
											<input
												type="email"
												autoComplete="email"
												className={fieldClass}
												{...field}
											/>
										</FormControl>
										<FormMessage />
									</FormItem>
								)}
							/>
							<FormField
								control={form.control}
								name="message"
								render={({ field }) => (
									<FormItem>
										<FormLabel>{copy.message}</FormLabel>
										<FormControl>
											<textarea
												placeholder={copy.placeholder}
												className={cn(fieldClass, "min-h-40 resize-none py-3")}
												{...field}
											/>
										</FormControl>
										<FormMessage />
									</FormItem>
								)}
							/>
							{captchaEnabled ? (
								<TurnstileCaptcha
									ref={turnstileRef}
									onSuccess={handleSuccess}
									onError={handleError}
									onExpire={handleExpire}
								/>
							) : null}
							<button
								type="submit"
								disabled={
									submitMutation.isPending || (captchaEnabled && !captchaToken)
								}
								className="marketing-btn marketing-btn-primary disabled:cursor-not-allowed disabled:opacity-50"
							>
								{submitMutation.isPending ? copy.sending : copy.submit}
							</button>
						</form>
					</Form>
				</div>
			</MarketingFrame>
		</>
	);
}
