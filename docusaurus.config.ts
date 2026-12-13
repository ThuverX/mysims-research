import {themes as prismThemes} from 'prism-react-renderer';
import type {Config} from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';

// This runs in Node.js - Don't use client-side code here (browser APIs, JSX...)

const config: Config = {
	title: 'MySims Research',
	tagline: 'Dinosaurs are cool',
	favicon: 'img/favicon.ico',
	
	// Future flags, see https://docusaurus.io/docs/api/docusaurus-config#future
	future: {
		v4: true, // Improve compatibility with the upcoming Docusaurus v4
	},
	
	// Set the production url of your site here
	url: 'https://thuverx.github.io/',
	// Set the /<baseUrl>/ pathname under which your site is served
	// For GitHub pages deployment, it is often '/<projectName>/'
	baseUrl: '/mysims-research/',
	
	// GitHub pages deployment config.
	// If you aren't using GitHub pages, you don't need these.
	organizationName: 'thuverx', // Usually your GitHub org/user name.
	projectName: 'mysims-research', // Usually your repo name.
	
	onBrokenLinks: 'throw',
	onBrokenMarkdownLinks: 'warn',
	
	// Even if you don't use internationalization, you can use this field to set
	// useful metadata like html lang. For example, if your site is Chinese, you
	// may want to replace "en" with "zh-Hans".
	i18n: {
		defaultLocale: 'en',
		locales: ['en'],
	},
	
	presets: [
		[
			'classic',
			{
				docs: {
					sidebarPath: './sidebars.ts',
					routeBasePath: '/',
					editUrl:
					'https://github.com/ThuverX/mysims-research/blob/main/',
				},
				theme: {
					customCss: './src/css/custom.css',
				},
			} satisfies Preset.Options,
		],
	],
	
	themeConfig: {
		// Replace with your project's social card
		image: 'img/docusaurus-social-card.jpg',
		colorMode: {
			defaultMode: 'light',
			respectPrefersColorScheme: true,
		},
		navbar: {
			title: 'MySims Research',
			items: [],
		},
		footer: {
			style: 'dark',
			links: [
				{
					title: 'Community',
					items: [
						{
							label: 'MySims Clubhouse Discord',
							href: 'https://discord.gg/2j9mU6zNJH',
						},
						{
							label: 'GitHub',
							href: 'https://github.com/ThuverX/mysims-research',
						}
					],
				}
			],
			copyright: `
				<div>Copyright © ${new Date().getFullYear()} ThuverX</div>
				<small>
					Unofficial fan research project, not affiliated with or endorsed by Electronic Arts.
					MySims, its file formats and the sample files used in previews belong to EA and are shown for illustration and research only.
					<a class="footer__link-item" style="text-decoration: underline" href="/mysims-research/#disclaimer">Full disclaimer</a>
				</small>
			`,
		},
		prism: {
			theme: prismThemes.github,
			darkTheme: prismThemes.dracula,
			additionalLanguages: [
				'lua', 'cpp', 'diff'
			]
		},
	} satisfies Preset.ThemeConfig,
};

export default config;
