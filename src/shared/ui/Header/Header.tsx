import { Text } from '@mantine/core';

import classes from './Header.module.css';

type HeaderProps = {
  myAdsQuanity: number;
};

const formatAdsCountLabel = (count: number) => {
  const remainder10 = count % 10;
  const remainder100 = count % 100;

  if (remainder10 === 1 && remainder100 !== 11) {
    return `${count} объявление`;
  }

  if (
    remainder10 >= 2 &&
    remainder10 <= 4 &&
    !(remainder100 >= 12 && remainder100 <= 14)
  ) {
    return `${count} объявления`;
  }

  return `${count} объявлений`;
};

export function HeaderSimple({ myAdsQuanity }: HeaderProps) {
  return (
    <header className={classes.header}>
      <div className={classes.inner}>
        <Text component="h1" className={classes.title}>
          Мои объявления
        </Text>
        <Text className={classes.subtitle}>{formatAdsCountLabel(myAdsQuanity)}</Text>
      </div>
    </header>
  );
}
