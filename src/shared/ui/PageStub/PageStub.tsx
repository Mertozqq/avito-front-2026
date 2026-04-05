import { Container, Paper, Stack, Text, Title } from '@mantine/core';
import type { PropsWithChildren } from 'react';

type PageStubProps = PropsWithChildren<{
  title: string;
  description: string;
}>;

export const PageStub = ({ title, description, children }: PageStubProps) => {
  return (
    <Container size="lg" py={{ base: 24, sm: 40 }}>
      <Paper
        radius={28}
        p={{ base: 'lg', sm: 'xl' }}
        shadow="xl"
        style={{
          backgroundColor: 'rgba(255, 255, 255, 0.88)',
          border: '1px solid rgba(148, 163, 184, 0.22)',
          backdropFilter: 'blur(16px)',
        }}
      >
        <Stack gap="lg">
          <Stack gap={8}>
            <Title order={1} fz={{ base: 32, sm: 44 }} lh={1.05}>
              {title}
            </Title>
            <Text c="dimmed" maw={720} size="lg">
              {description}
            </Text>
          </Stack>

          <Stack gap="md">{children}</Stack>
        </Stack>
      </Paper>
    </Container>
  );
};
