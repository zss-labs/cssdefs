create({
  a: {
    margin: 0,
    color: { default: 'red', '@media (width > 1px)': { ':hover': '#fff' } },
    '::before': { display: { default: null, ':hover': 'block' } },
  },
  dynamic: (width: string) => ({ width }),
});
create({
  a: {
    // @ts-expect-error
    padding: '4pxx',
    color: {
      default: 'red',
      // @ts-expect-error
      ':hover': 'gren',
      '@media (width > 1px)': {
        // @ts-expect-error
        ':hover': 'bleu',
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
