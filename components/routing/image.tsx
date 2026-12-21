import type { ImgHTMLAttributes, ReactElement } from "react";

export type ImageProps = ImgHTMLAttributes<HTMLImageElement> & {
	src: string;
	alt: string;
	priority?: boolean;
};

export default function Image({
	priority,
	...props
}: ImageProps): ReactElement {
	const { alt, ...imageProps } = props;
	return (
		<img alt={alt} loading={priority ? "eager" : "lazy"} {...imageProps} />
	);
}
