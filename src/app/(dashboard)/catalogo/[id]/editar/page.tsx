import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getPrisma } from "@/db/client";
import { requirePrimaryBusiness } from "@/db/primary-business";
import { requireAuthenticatedUser } from "@/lib/auth/require-authenticated-user";
import { BackToCatalogLink } from "../../_components/back-to-catalog-link";
import { deleteProductImage } from "../../actions";
import { ProductForm } from "../../product-form";
import { isMachineTimeUnit } from "@/domain/pricing/price-selection";

export const metadata: Metadata = { title: "Editar producto" };

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAuthenticatedUser(); const business=await requirePrimaryBusiness(); const {id}=await params; const prisma=getPrisma();
  const [product,materials,printers,categories]=await Promise.all([
    prisma.product.findFirst({where:{id,businessId:business.id},include:{materials:true,images:{orderBy:{position:"asc"}}}}),
    prisma.material.findMany({where:{businessId:business.id,isActive:true},orderBy:{name:"asc"}}),
    prisma.printer.findMany({where:{businessId:business.id},orderBy:{name:"asc"}}),
    prisma.productCategory.findMany({where:{businessId:business.id},orderBy:{name:"asc"},select:{name:true,isActive:true}}),
  ]); if(!product) notFound();
  return <div className="mx-auto max-w-7xl space-y-6 px-5 py-8 md:px-8 lg:px-10 lg:py-10"><div className="space-y-5"><BackToCatalogLink /><header><p className="section-kicker">Edición</p><h1 className="mt-2 text-3xl font-semibold">{product.name}</h1></header></div>
    {product.images.length?<details className="surface-card overflow-hidden"><summary className="flex min-h-14 cursor-pointer items-center gap-3 px-5 py-4 font-semibold sm:px-6">Fotografías guardadas ({product.images.length})</summary><div className="grid gap-4 border-t border-line p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-5">{product.images.map(image=><article key={image.id}><div className="relative aspect-square overflow-hidden rounded-xl bg-brand-50"><Image src={image.publicUrl} alt={image.altText??product.name} fill sizes="200px" className="object-cover"/></div><form action={deleteProductImage} className="mt-2"><input type="hidden" name="imageId" value={image.id}/><button className="min-h-11 text-sm font-semibold text-red-600">Eliminar imagen</button></form></article>)}</div></details>:null}
    <ProductForm categories={categories} business={{currencyCode:business.currencyCode,electricityRate:Number(business.electricityRate),laborHourlyCost:Number(business.laborHourlyCost),defaultMarginPercent:business.defaultMarginBasisPoints/100}} materials={materials.map(material=>({id:material.id,name:material.name,unit:material.unit,unitCost:Number(material.unitCost)}))} printers={printers.map(printer=>({id:printer.id,name:printer.name,machineHourlyCost:Number(printer.machineHourlyCost),powerWatts:printer.powerWatts??0}))} existingImageCount={product.images.length} initialValues={{id:product.id,name:product.name,category:product.category,description:product.description??"",publicDescription:product.publicDescription??"",printerId:product.printerId??printers[0]?.id??"",machineMinutes:product.machineMinutes,machineTimeUnit:isMachineTimeUnit(product.machineTimeUnit)?product.machineTimeUnit:"minutes",manualPrice:product.manualPrice?.toString()??"",laborMinutes:product.laborMinutes,additionalCost:Number(product.additionalCost),failureRatePercent:product.failureRateBasisPoints/100,commissionPercent:product.commissionBasisPoints/100,marginPercent:product.targetMarginBasisPoints/100,materials:product.materials.map(item=>({materialId:item.materialId,quantity:Number(item.quantity)}))}}/>
  </div>;
}
