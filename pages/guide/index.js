// UI 크기 가이드 (/guide, /guide?s=04). 내용은 모두 guide/ 폴더에 있다.
import Head from "next/head";
import GuidePage from "@/guide/GuidePage";

export default function Guide() {
  return (
    <>
      <Head>
        <title>UI 크기 가이드</title>
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
      </Head>
      <GuidePage />
    </>
  );
}
