document.addEventListener('DOMContentLoaded', () => {
  const savedTheme = localStorage.getItem('lyfbite-theme');
  if (savedTheme === 'dark') {
    document.documentElement.setAttribute('data-theme', 'dark');
  }
});
