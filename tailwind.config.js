import defaultTheme from 'tailwindcss/defaultTheme';
import forms from '@tailwindcss/forms';

/** @type {import('tailwindcss').Config} */
export default {
    content: [
        './vendor/laravel/framework/src/Illuminate/Pagination/resources/views/*.blade.php',
        './storage/framework/views/*.php',
        './resources/views/**/*.blade.php',
        './resources/js/**/*.jsx',
    ],

    theme: {
        extend: {
            fontFamily: {
                sans: ['Nunito', 'Lato', ...defaultTheme.fontFamily.sans],
            },
            colors: {
                brand: {
                    blue: '#17ACE3',
                    'blue-dark': '#1290C4',
                    'blue-pale': '#E8F6FC',
                    'blue-light': '#f4fbfe',
                    silver: '#939598',
                    'body-text': '#2C2C2C',
                    'steel-blue': '#2484C6',
                    'light-tint': '#E8F5FC',
                },
            },
        },
    },

    plugins: [forms],
};
