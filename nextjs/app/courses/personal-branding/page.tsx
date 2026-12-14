import { PbcCoursePage, pbcMetadata } from './PbcCoursePage'

export const metadata = pbcMetadata('standard')

export default function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <PbcCoursePage planId="standard" searchParams={searchParams} />
}
