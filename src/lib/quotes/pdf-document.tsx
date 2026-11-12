import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { formatMoney, shortId } from "@/domain/operations/format";
import { quoteTotal } from "@/domain/quotes/workflow";
import { QUOTE_HEADER_COLOR } from "./brand";

export type QuotePdfData = {
  id: string; businessName: string; currency: string; date: string; validUntil: string | null; validityLegend: string | null;
  name: string; email: string | null; phone: string | null; notes: string | null;
  deliveryTerms: string | null; paymentTerms: string | null; draft: boolean;
  versionNumber?: number; adjustmentReason?: string | null;
  items: { id: string; description: string; quantity: number; unitPrice: string; image: Buffer | null }[];
};

const styles = StyleSheet.create({
  page: { padding: 38, paddingTop: 130, paddingBottom: 100, fontFamily: "Helvetica", fontSize: 10, color: "#18344b" },
  header: { position: "absolute", top: 0, left: 0, right: 0, height: 105, backgroundColor: QUOTE_HEADER_COLOR, paddingHorizontal: 38, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: 5, borderBottomColor: "#ffae29" },
  logo: { width: 160, height: 62, objectFit: "contain" },
  headerText: { color: "#ffffff", textAlign: "right" },
  kicker: { fontSize: 8, color: "#667b8c", letterSpacing: 1.2, marginBottom: 6, fontFamily: "Helvetica-Bold" },
  title: { fontSize: 20, lineHeight: 1.2, fontFamily: "Helvetica-Bold", marginBottom: 8 },
  meta: { flexDirection: "row", justifyContent: "space-between", marginBottom: 24, gap: 20 },
  client: { width: "58%" },
  dates: { width: "38%", textAlign: "right" },
  name: { fontSize: 15, lineHeight: 1.3, fontFamily: "Helvetica-Bold", marginBottom: 4 },
  tableHead: { flexDirection: "row", padding: 10, backgroundColor: "#edf4f8", fontSize: 8, fontFamily: "Helvetica-Bold", marginBottom: 6 },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: "#e5edf2" },
  product: { width: "52%", flexDirection: "row", alignItems: "center", paddingRight: 12 },
  photo: { width: 62, height: 62, objectFit: "contain", marginRight: 10 },
  placeholder: { width: 62, height: 62, backgroundColor: "#edf4f8", alignItems: "center", justifyContent: "center", marginRight: 10, color: "#667b8c", fontSize: 7 },
  description: { flex: 1, lineHeight: 1.4 },
  quantity: { width: "10%", textAlign: "center" },
  amount: { width: "19%", textAlign: "right" },
  total: { marginTop: 18, marginLeft: "auto", width: "48%", backgroundColor: "#0b2438", color: "#ffffff", padding: 16, borderRadius: 6 },
  totalValue: { fontSize: 24, lineHeight: 1.2, fontFamily: "Helvetica-Bold", marginTop: 3 },
  terms: { marginTop: 22, paddingTop: 13, borderTopWidth: 1, borderTopColor: "#e5edf2" },
  paragraph: { lineHeight: 1.5 },
  validity: { marginTop: 10, fontSize: 9, lineHeight: 1.4, color: "#506578" },
  footer: { position: "absolute", bottom: 0, left: 0, right: 0, height: 72, backgroundColor: "#edf4f8", borderTopWidth: 2, borderTopColor: "#ffae29", color: "#506578" },
  footerBrand: { position: "absolute", top: 12, left: 38, width: 315, height: 17, fontFamily: "Helvetica-Bold", fontSize: 10, maxLines: 1, textOverflow: "ellipsis", color: QUOTE_HEADER_COLOR },
  footerNote: { position: "absolute", top: 32, left: 38, width: 340, height: 13, fontSize: 8 },
  footerThanks: { position: "absolute", top: 48, left: 38, width: 340, height: 13, fontSize: 8 },
  footerPage: { position: "absolute", top: 12, right: 38, width: 140, height: 16, fontSize: 9, textAlign: "right", color: QUOTE_HEADER_COLOR },
  footerFolio: { position: "absolute", top: 32, right: 38, width: 140, height: 13, fontSize: 8, textAlign: "right" },
});

export function QuotePdfDocument({ data, logo }: { data: QuotePdfData; logo: Buffer }) {
  const money = (value: number | string) => formatMoney(value, data.currency);
  return <Document title={`Cotización COT-${shortId(data.id)}`} author={data.businessName} subject="Propuesta comercial">
    <Page size="A4" style={styles.page} wrap>
      <View style={styles.header} fixed>
        {/* eslint-disable-next-line jsx-a11y/alt-text */}
        <Image src={{ data: logo, format: "png" }} style={styles.logo} />
        <View style={styles.headerText}><Text style={styles.title}>COTIZACIÓN</Text><Text>COT-{shortId(data.id)} · Versión {data.versionNumber ?? 1}</Text>{data.draft && <Text>BORRADOR · NO EMITIDA</Text>}</View>
      </View>
      <View style={styles.meta} wrap={false}>
        <View style={styles.client}><Text style={styles.kicker}>PREPARADA PARA</Text><Text style={styles.name}>{data.name}</Text>{data.email && <Text>{data.email}</Text>}{data.phone && <Text>{data.phone}</Text>}</View>
        <View style={styles.dates}><Text style={styles.kicker}>{data.businessName}</Text><Text>Emisión: {data.date}</Text><Text>Vigencia: {data.validUntil ?? "Por acordar"}</Text></View>
      </View>
      <Text style={styles.kicker}>TU PROPUESTA PERSONALIZADA</Text>
      <View style={styles.tableHead} wrap={false}><Text style={{ width: "52%" }}>PRODUCTO / DESCRIPCIÓN</Text><Text style={styles.quantity}>CANT.</Text><Text style={styles.amount}>P. UNITARIO</Text><Text style={styles.amount}>IMPORTE</Text></View>
      {data.items.map(item => <View key={item.id} style={styles.row} wrap={false}>
        <View style={styles.product}>
          {/* eslint-disable-next-line jsx-a11y/alt-text */}
          {item.image ? <Image src={{ data: item.image, format: "jpg" }} style={styles.photo} /> : <View style={styles.placeholder}><Text>Sin imagen</Text></View>}
          <Text style={styles.description}>{item.description}</Text>
        </View>
        <Text style={styles.quantity}>{item.quantity}</Text><Text style={styles.amount}>{money(item.unitPrice)}</Text><Text style={styles.amount}>{money(quoteTotal([item]))}</Text>
      </View>)}
      <View style={styles.total} wrap={false}><Text>TOTAL · {data.currency}</Text><Text style={styles.totalValue}>{money(quoteTotal(data.items))}</Text></View>
      {data.validityLegend && <Text style={styles.validity} wrap={false}>{data.validityLegend}</Text>}
      {[
        ["MOTIVO DEL AJUSTE", data.adjustmentReason], ["COMENTARIOS PARA EL CLIENTE", data.notes], ["TIEMPO DE ENTREGA", data.deliveryTerms], ["CONDICIONES DE PAGO", data.paymentTerms],
      ].map(([title, text]) => text ? <View style={styles.terms} key={title}><Text style={styles.kicker} minPresenceAhead={30}>{title}</Text><Text style={styles.paragraph}>{text}</Text></View> : null)}
      <View style={styles.footer} fixed>
        <Text style={styles.footerBrand}>{data.businessName}</Text>
        <Text style={styles.footerNote}>Propuesta comercial · No es un comprobante fiscal</Text>
        <Text style={styles.footerThanks}>Gracias por confiar en nosotros.</Text>
        <Text style={styles.footerPage} render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
        <Text style={styles.footerFolio}>COT-{shortId(data.id)}</Text>
      </View>
    </Page>
  </Document>;
}
