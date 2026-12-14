import { PbcCoursePage, pbcMetadata } from '../personal-branding/PbcCoursePage'

export const metadata = pbcMetadata('premium')

export default function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <PbcCoursePage planId="premium" searchParams={searchParams} />
}
