declare const size: number;
declare const name: string;
create({
  base: {
    animation: `${name} 1s linear infinite`,
    color: 'var(--color)',
    margin: 0,
    padding: `${size}px`,
    ':hover': { border: '1px solid red' },
  },
  vendor: { outline: '4px auto -webkit-focus-ring-color' },
  dynamic: (width: string) => ({ width }),
});
create({
  a: {
    // @ts-expect-error
    padding: '4pxx',
    '@media (width > 600px)': {
      ':focus': {
        // @ts-expect-error
        display: 'blok',
      },
    },
  },
});
create({
  container: {
    // @ts-expect-error
    padding: '4pxx',
  },
  d: {
    // @ts-expect-error
    display: 'blok',
  },
});
create({ content: { padding: '4px' }, grid: { display: 'grid' } });
