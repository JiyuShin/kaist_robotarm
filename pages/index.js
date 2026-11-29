import Head from "next/head";
import RobotDisplay from "@/components/RobotDisplay";

export default function Home() {
  return (
    <>
      <Head>
        <title>Robot Arm Display</title>
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
        {[300, 400, 500].map((w) => (
          <link key={w} rel="preload" href={`/fonts/WantedSans-${w}.woff2`} as="font" type="font/woff2" crossOrigin="anonymous" />
        ))}
      </Head>
      <RobotDisplay />
    </>
  );
}
